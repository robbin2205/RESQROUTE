import logging
import math
from typing import List, Optional
from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.schemas.routing import (
    RouteAlternative,
    RouteResponse,
    LatLng,
    CorridorAnalytics,
    HospitalRerouteScenario,
)
from app.services.osrm_service import osrm_service
from app.services.google_routes_service import google_routes_service
from app.services.tomtom_service import tomtom_service
from app.services.corridor_intelligence_service import (
    find_triage_diversion,
    find_second_closest_hospital,
)

logger = logging.getLogger(__name__)

class RouteComparisonService:
    async def _fetch_raw_routes(
        self,
        origin_lat: float,
        origin_lng: float,
        dest_lat: float,
        dest_lng: float,
        vehicle_mode: str,
        preferred_provider: Optional[str] = None,
    ) -> tuple[List[RouteAlternative], str, bool]:
        provider_used = "OSRM Baseline Routing Engine"
        traffic_available = False
        routes: List[RouteAlternative] = []

        if preferred_provider == "google" and google_routes_service.is_configured():
            g_routes = await google_routes_service.get_routes(
                origin_lat, origin_lng, dest_lat, dest_lng, vehicle_mode
            )
            if g_routes:
                return g_routes, "Google Routes API (Traffic Aware)", True

        if tomtom_service.is_configured():
            tt_routes = await tomtom_service.get_traffic_routes(
                origin_lat, origin_lng, dest_lat, dest_lng, vehicle_mode
            )
            if tt_routes:
                return tt_routes, "TomTom Live Traffic-Aware Routing", True

        routes = await osrm_service.get_routes(
            origin_lat, origin_lng, dest_lat, dest_lng, vehicle_mode
        )
        provider_used = "OSRM Baseline Engine (OpenStreetMap)"
        for r in routes:
            if not r.corridor_analytics:
                sharp_turns = sum(
                    1
                    for s in r.steps
                    if any(k in (s.instruction or "").lower() for k in ["sharp", "uturn", "rotary", "roundabout"])
                )
                penalty = 8 if vehicle_mode == "fire_service" else 5
                r.corridor_analytics = CorridorAnalytics(
                    maneuverability_score=max(40, min(100, 100 - sharp_turns * penalty)),
                    sharp_turns_count=sharp_turns,
                    no_traffic_duration_minutes=r.duration_minutes,
                    live_traffic_delay_minutes=0.0,
                    incident_warnings_count=0,
                    is_blocked_by_closure=False,
                )
        return routes, provider_used, traffic_available

    async def _compute_outer_detour_route(
        self,
        origin_lat: float,
        origin_lng: float,
        dest_lat: float,
        dest_lng: float,
        vehicle_mode: str,
    ) -> Optional[RouteAlternative]:
        """Computes a genuine longer outer detour route via a perpendicular offset waypoint."""
        mid_lat = (origin_lat + dest_lat) / 2.0
        mid_lng = (origin_lng + dest_lng) / 2.0
        dlat = dest_lat - origin_lat
        dlng = dest_lng - origin_lng
        norm = math.hypot(dlat, dlng) or 0.01
        # ~3.2 km lateral offset perpendicular to direct line
        offset = 0.03
        via_lat = mid_lat + (-dlng / norm) * offset
        via_lng = mid_lng + (dlat / norm) * offset

        if tomtom_service.is_configured():
            detour_routes = await tomtom_service.get_traffic_routes(
                origin_lat, origin_lng, dest_lat, dest_lng, vehicle_mode,
                via_lat=via_lat, via_lng=via_lng,
            )
            if detour_routes:
                detour_routes[0].summary = f"Outer Detour ({detour_routes[0].summary})"
                return detour_routes[0]

        osrm_detour = await osrm_service.get_routes(origin_lat, origin_lng, via_lat, via_lng, vehicle_mode)
        osrm_tail = await osrm_service.get_routes(via_lat, via_lng, dest_lat, dest_lng, vehicle_mode)
        if osrm_detour and osrm_tail:
            r1, r2 = osrm_detour[0], osrm_tail[0]
            coords = r1.geometry.get("coordinates", []) + r2.geometry.get("coordinates", [])
            return RouteAlternative(
                route_index=1,
                summary="Outer Ring Detour (Longest Open Road)",
                distance_km=round(r1.distance_km + r2.distance_km, 2),
                duration_minutes=round(r1.duration_minutes + r2.duration_minutes, 1),
                duration_seconds=r1.duration_seconds + r2.duration_seconds,
                duration_type="baseline",
                traffic_level="moderate",
                geometry={"type": "LineString", "coordinates": coords},
                steps=r1.steps + r2.steps,
                warnings=["Only open detour after shorter roads blocked."],
            )
        return None

    async def compute_and_compare_routes(
        self,
        origin_lat: float,
        origin_lng: float,
        dest_lat: float,
        dest_lng: float,
        vehicle_mode: str = "ambulance",
        preferred_provider: Optional[str] = None,
        simulate_short_road_blocks: bool = False,
        destination_label: Optional[str] = None,
        db: Optional[Session] = None,
    ) -> RouteResponse:
        routes, provider_used, traffic_available = await self._fetch_raw_routes(
            origin_lat, origin_lng, dest_lat, dest_lng, vehicle_mode, preferred_provider
        )

        # Demo Scenario: Block all short roads to Hospital A except the longest one,
        # then reroute to the hospital 2nd closest to the driver's current location.
        if simulate_short_road_blocks and vehicle_mode == "ambulance" and db is not None and routes:
            if len(routes) < 2:
                detour = await self._compute_outer_detour_route(
                    origin_lat, origin_lng, dest_lat, dest_lng, vehicle_mode
                )
                if detour:
                    detour.route_index = len(routes)
                    routes.append(detour)

            # Identify longest route to Hospital A (kept open) vs shorter routes (blocked)
            longest_idx = max(range(len(routes)), key=lambda i: (routes[i].distance_km, routes[i].duration_minutes))
            longest_open = routes[longest_idx].model_copy(deep=True)
            longest_open.is_recommended = False
            longest_open.recommendation_reason = (
                f"Only open detour to {destination_label or 'Hospital A'} "
                f"({longest_open.distance_km} km, {longest_open.duration_minutes} min) — shorter roads blocked."
            )

            blocked_short: List[RouteAlternative] = []
            for i, r in enumerate(routes):
                if i != longest_idx:
                    b = r.model_copy(deep=True)
                    if b.corridor_analytics:
                        b.corridor_analytics.is_blocked_by_closure = True
                    b.is_recommended = False
                    b.recommendation_reason = "Simulated roadblock: Short access corridor closed."
                    b.warnings = ["SIMULATED BLOCK: Short/direct corridor closed."] + b.warnings
                    blocked_short.append(b)

            # Find 2nd closest hospital from current location and route there
            second_hosp = find_second_closest_hospital(
                db=db,
                origin_lat=origin_lat,
                origin_lng=origin_lng,
                exclude_dest_lat=dest_lat,
                exclude_dest_lng=dest_lng,
            )

            if second_hosp:
                rerouted_routes, r_provider, r_traffic = await self._fetch_raw_routes(
                    origin_lat, origin_lng,
                    second_hosp.latitude, second_hosp.longitude,
                    vehicle_mode, preferred_provider,
                )
                if rerouted_routes:
                    best_reroute = min(rerouted_routes, key=lambda rt: rt.duration_minutes)
                    best_reroute.is_recommended = True
                    time_saved = round(max(0.0, longest_open.duration_minutes - best_reroute.duration_minutes), 1)
                    dist_saved = round(max(0.0, longest_open.distance_km - best_reroute.distance_km), 2)
                    best_reroute.recommendation_reason = (
                        f"Rerouted to 2nd closest hospital ({second_hosp.facility_name}): "
                        f"{best_reroute.duration_minutes} min ({best_reroute.distance_km} km) vs "
                        f"{longest_open.duration_minutes} min longest detour."
                    )

                    scenario = HospitalRerouteScenario(
                        original_hospital_name=destination_label or "Target Hospital A",
                        blocked_short_routes=blocked_short,
                        longest_open_route=longest_open,
                        rerouted_hospital=second_hosp,
                        rerouted_routes=rerouted_routes,
                        time_saved_minutes=time_saved,
                        distance_saved_km=dist_saved,
                        summary=(
                            f"Short roads to {destination_label or 'Hospital A'} blocked ({len(blocked_short)} closed). "
                            f"Remaining longest detour is {longest_open.distance_km} km ({longest_open.duration_minutes} min). "
                            f"Auto-rerouted to 2nd closest hospital: {second_hosp.facility_name} "
                            f"({best_reroute.distance_km} km, {best_reroute.duration_minutes} min)."
                        ),
                    )

                    best_idx_reroute = rerouted_routes.index(best_reroute)
                    return RouteResponse(
                        provider=r_provider,
                        vehicle_mode=vehicle_mode,
                        origin=LatLng(latitude=origin_lat, longitude=origin_lng),
                        destination=LatLng(
                            latitude=second_hosp.latitude,
                            longitude=second_hosp.longitude,
                            label=second_hosp.facility_name,
                        ),
                        routes=rerouted_routes,
                        selected_route_index=best_idx_reroute,
                        traffic_available=r_traffic,
                        all_routes_blocked=False,
                        triage_diversion=second_hosp,
                        hospital_reroute_scenario=scenario,
                        timestamp=datetime.now(timezone.utc).isoformat(),
                    )

        # Normal evaluation & ranking
        all_blocked = False
        triage_diversion = None
        selected_idx = 0

        if routes:
            open_indices = [
                idx for idx, r in enumerate(routes)
                if not (r.corridor_analytics and r.corridor_analytics.is_blocked_by_closure)
            ]

            if not open_indices:
                all_blocked = True
                candidate_indices = list(range(len(routes)))
                if db is not None:
                    triage_diversion = find_triage_diversion(
                        db=db,
                        origin_lat=origin_lat,
                        origin_lng=origin_lng,
                        dest_lat=dest_lat,
                        dest_lng=dest_lng,
                        vehicle_mode=vehicle_mode,
                    )
            else:
                candidate_indices = open_indices

            best_idx = candidate_indices[0]
            min_score = float("inf")

            for idx in candidate_indices:
                r = routes[idx]
                effective_score = r.duration_minutes
                if vehicle_mode == "fire_service" and r.corridor_analytics:
                    if r.corridor_analytics.maneuverability_score < 70:
                        effective_score *= 1.12

                if effective_score < min_score:
                    min_score = effective_score
                    best_idx = idx

            selected_idx = best_idx

            for idx, r in enumerate(routes):
                is_closed = bool(r.corridor_analytics and r.corridor_analytics.is_blocked_by_closure)
                r.is_recommended = (idx == best_idx) and not all_blocked

                if is_closed:
                    r.recommendation_reason = "Road closure reported on this corridor."
                elif r.is_recommended:
                    if r.duration_type == "traffic_adjusted":
                        r.recommendation_reason = (
                            f"Fastest live traffic-aware route ({r.duration_minutes} min, {r.distance_km} km"
                            + (f", +{r.traffic_delay_minutes}m delay" if r.traffic_delay_minutes > 0 else ", clear flow")
                            + ")."
                        )
                    else:
                        r.recommendation_reason = (
                            f"Fastest baseline travel time ({r.duration_minutes} min, {r.distance_km} km). "
                            "Live traffic not configured."
                        )
                else:
                    diff = round(r.duration_minutes - routes[best_idx].duration_minutes, 1)
                    r.recommendation_reason = f"+{diff} min compared to fastest route."

        return RouteResponse(
            provider=provider_used,
            vehicle_mode=vehicle_mode,
            origin=LatLng(latitude=origin_lat, longitude=origin_lng),
            destination=LatLng(latitude=dest_lat, longitude=dest_lng),
            routes=routes,
            selected_route_index=selected_idx,
            traffic_available=traffic_available,
            all_routes_blocked=all_blocked,
            triage_diversion=triage_diversion,
            timestamp=datetime.now(timezone.utc).isoformat(),
        )

route_comparison_service = RouteComparisonService()
