import logging
import math
from typing import List, Optional
import httpx

from app.schemas.routing import RouteAlternative, RouteStep
from app.config import settings
from app.utils.distance import haversine_distance_km

logger = logging.getLogger(__name__)

class OSRMService:
    def __init__(self, base_url: Optional[str] = None):
        self.base_url = (base_url or settings.OSRM_BASE_URL).rstrip("/")

    async def get_routes(
        self,
        origin_lat: float,
        origin_lng: float,
        dest_lat: float,
        dest_lng: float,
        vehicle_mode: str = "ambulance",
    ) -> List[RouteAlternative]:
        """
        Requests routing from OSRM demo server.
        Coordinates in OSRM URL format: {lon},{lat};{lon},{lat}
        """
        url = (
            f"{self.base_url}/route/v1/driving/"
            f"{origin_lng},{origin_lat};{dest_lng},{dest_lat}"
            f"?overview=full&geometries=geojson&alternatives=true&steps=true"
        )

        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                response = await client.get(url)
                if response.status_code == 200:
                    data = response.json()
                    if data.get("code") == "Ok" and data.get("routes"):
                        return self._parse_osrm_routes(data["routes"], vehicle_mode)
                    else:
                        logger.warning("OSRM returned code %s: %s", data.get("code"), data.get("message"))
                else:
                    logger.warning("OSRM returned HTTP %d", response.status_code)
        except Exception as exc:
            logger.warning("OSRM request failed (%s). Triggering fallback geometry.", exc)

        # Fallback to local baseline routing
        return self._generate_fallback_routes(origin_lat, origin_lng, dest_lat, dest_lng, vehicle_mode)

    def _parse_osrm_routes(self, osrm_routes: list, vehicle_mode: str) -> List[RouteAlternative]:
        alternatives: List[RouteAlternative] = []

        for idx, r in enumerate(osrm_routes):
            dist_km = round(r.get("distance", 0.0) / 1000.0, 2)
            dur_s = float(r.get("duration", 0.0))
            dur_m = round(dur_s / 60.0, 1)

            # Turn-by-turn steps
            steps: List[RouteStep] = []
            legs = r.get("legs", [])
            for leg in legs:
                for step in leg.get("steps", []):
                    maneuver = step.get("maneuver", {})
                    type_str = maneuver.get("type", "turn")
                    modifier = maneuver.get("modifier", "")
                    name = step.get("name") or "Unnamed Road"
                    instruction = f"{type_str.capitalize()} {modifier} onto {name}".strip()
                    if type_str == "depart":
                        instruction = f"Head on {name}"
                    elif type_str == "arrive":
                        instruction = f"Arrive at destination on {name}"

                    steps.append(
                        RouteStep(
                            instruction=instruction,
                            distance_meters=round(step.get("distance", 0.0), 1),
                            duration_seconds=round(step.get("duration", 0.0), 1),
                            name=name,
                        )
                    )

            # Geometry GeoJSON
            geometry = r.get("geometry", {})
            summary = (
                f"Via {legs[0].get('summary')}"
                if legs and legs[0].get("summary")
                else f"Route {idx + 1}"
            )

            # Warnings specific to emergency modes
            warnings = []
            if vehicle_mode == "fire_service":
                warnings.append("Notice: Heavy fire tender turning clearance requires verification.")
            warnings.append("Baseline OSRM route: Does not incorporate live real-time traffic speeds.")

            alternatives.append(
                RouteAlternative(
                    route_index=idx,
                    summary=summary,
                    distance_km=dist_km,
                    duration_minutes=dur_m,
                    duration_seconds=dur_s,
                    duration_type="baseline",
                    traffic_level="unknown",
                    traffic_delay_minutes=0.0,
                    is_recommended=(idx == 0),
                    recommendation_reason="Fastest baseline travel time via OSRM road graph" if idx == 0 else None,
                    geometry=geometry,
                    steps=steps,
                    warnings=warnings,
                )
            )

        return alternatives

    def _generate_fallback_routes(
        self,
        lat1: float,
        lon1: float,
        lat2: float,
        lon2: float,
        vehicle_mode: str,
    ) -> List[RouteAlternative]:
        """
        Generates structured realistic fallback baseline routes using Bengaluru road grid vectors
        when the external OSRM public server is momentarily unreachable.
        """
        dist_direct = haversine_distance_km(lat1, lon1, lat2, lon2)
        # Urban circuity factor in Bengaluru averages 1.35x to 1.55x direct distance
        est_dist_km = round(max(dist_direct * 1.38, 0.4), 2)
        # Average baseline speed 28 km/h
        est_duration_min = round((est_dist_km / 28.0) * 60.0, 1)

        # Generate polyline coordinates simulating primary arterial navigation
        coords_route1 = [
            [lon1, lat1],
            [lon1 + (lon2 - lon1) * 0.35 + 0.002, lat1 + (lat2 - lat1) * 0.25],
            [lon1 + (lon2 - lon1) * 0.70 - 0.001, lat1 + (lat2 - lat1) * 0.75],
            [lon2, lat2],
        ]

        # Route alternative 2 (via outer arterial arc)
        coords_route2 = [
            [lon1, lat1],
            [lon1 - 0.004 + (lon2 - lon1) * 0.4, lat1 + (lat2 - lat1) * 0.4],
            [lon1 + 0.005 + (lon2 - lon1) * 0.8, lat1 + (lat2 - lat1) * 0.85],
            [lon2, lat2],
        ]

        steps_r1 = [
            RouteStep(instruction="Proceed onto primary roadway", distance_meters=350.0, duration_seconds=50.0, name="Main Road"),
            RouteStep(instruction="Continue straight along arterial corridor", distance_meters=est_dist_km * 700.0, duration_seconds=est_duration_min * 40.0, name="Ring Road Arterial"),
            RouteStep(instruction="Arrive at emergency destination", distance_meters=150.0, duration_seconds=30.0, name="Destination Approach"),
        ]

        r1 = RouteAlternative(
            route_index=0,
            summary="Primary Arterial Route (Baseline Fallback)",
            distance_km=est_dist_km,
            duration_minutes=est_duration_min,
            duration_seconds=est_duration_min * 60.0,
            duration_type="baseline",
            traffic_level="unknown",
            traffic_delay_minutes=0.0,
            is_recommended=True,
            recommendation_reason="Recommended baseline route based on standard road network speeds.",
            geometry={"type": "LineString", "coordinates": coords_route1},
            steps=steps_r1,
            warnings=[
                "Generated via local baseline fallback engine (OSRM demo server is offline or unreachable).",
                "Traffic condition is unknown.",
            ],
        )

        r2_dist = round(est_dist_km * 1.15, 2)
        r2_dur = round(est_duration_min * 1.18, 1)
        r2 = RouteAlternative(
            route_index=1,
            summary="Alternate Corridor (Baseline Fallback)",
            distance_km=r2_dist,
            duration_minutes=r2_dur,
            duration_seconds=r2_dur * 60.0,
            duration_type="baseline",
            traffic_level="unknown",
            traffic_delay_minutes=0.0,
            is_recommended=False,
            geometry={"type": "LineString", "coordinates": coords_route2},
            steps=steps_r1,
            warnings=["Secondary alternate baseline path."],
        )

        return [r1, r2]

osrm_service = OSRMService()

