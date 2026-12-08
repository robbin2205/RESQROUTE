import logging
from datetime import datetime, timezone
from typing import Any, Dict, List
import httpx

from app.config import settings
from app.schemas.routing import (
    RouteAlternative,
    RouteStep,
    RouteTrafficSegment,
    CorridorAnalytics,
)

logger = logging.getLogger(__name__)

class TomTomTrafficService:
    def __init__(self):
        self.api_key = settings.TOMTOM_API_KEY.strip()
        self.is_enabled = bool(
            settings.ENABLE_TOMTOM
            and self.api_key
            and self.api_key != "YOUR_TOMTOM_API_KEY_HERE"
        )
        self.base_url = "https://api.tomtom.com/traffic/services"
        self.routing_url = "https://api.tomtom.com/routing/1/calculateRoute"

    def is_configured(self) -> bool:
        return self.is_enabled

    async def get_traffic_routes(
        self,
        origin_lat: float,
        origin_lng: float,
        dest_lat: float,
        dest_lng: float,
        vehicle_mode: str = "ambulance",
        via_lat: float | None = None,
        via_lng: float | None = None,
        max_alternatives: int = 3,
    ) -> List[RouteAlternative]:
        """
        Calculates real-time traffic-aware routes and alternatives using TomTom Routing API.
        Extracts actual traffic jam/slowdown sections along the road geometry.
        """
        if not self.is_enabled:
            return []

        if via_lat is not None and via_lng is not None:
            waypoints = f"{origin_lat},{origin_lng}:{via_lat},{via_lng}:{dest_lat},{dest_lng}"
            alts = 0
        else:
            waypoints = f"{origin_lat},{origin_lng}:{dest_lat},{dest_lng}"
            alts = max_alternatives

        url = f"{self.routing_url}/{waypoints}/json"
        params = {
            "traffic": "true",
            "maxAlternatives": alts,
            "routeType": "fastest",
            "travelMode": "car",
            "sectionType": "traffic",
            "instructionsType": "text",
            "computeTravelTimeFor": "all",
            "key": self.api_key,
        }

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.get(url, params=params)
                if res.status_code == 200:
                    data = res.json()
                    raw_routes = data.get("routes", [])
                    if raw_routes:
                        return self._parse_tomtom_routes(raw_routes, vehicle_mode)
                else:
                    logger.warning("TomTom Routing API HTTP %d: %s", res.status_code, res.text[:200])
        except Exception as exc:
            logger.warning("TomTom Routing API request failed (%s). Falling back to OSRM.", exc)

        return []

    def _parse_tomtom_routes(self, raw_routes: list, vehicle_mode: str) -> List[RouteAlternative]:
        alternatives: List[RouteAlternative] = []

        for idx, r in enumerate(raw_routes):
            summary = r.get("summary", {})
            dist_m = float(summary.get("lengthInMeters", 0.0))
            dist_km = round(dist_m / 1000.0, 2)
            dur_s = float(summary.get("travelTimeInSeconds", 0.0))
            dur_m = round(dur_s / 60.0, 1)
            delay_s = float(summary.get("trafficDelayInSeconds", 0.0))
            delay_m = round(delay_s / 60.0, 1)
            no_traffic_s = float(summary.get("noTrafficTravelTimeInSeconds", dur_s))
            no_traffic_m = round(no_traffic_s / 60.0, 1)

            # Extract full coordinates from legs[0].points -> GeoJSON [lon, lat]
            legs = r.get("legs", [])
            points = legs[0].get("points", []) if legs else []
            coords = [[float(p["longitude"]), float(p["latitude"])] for p in points]

            # Extract real turn-by-turn guidance
            steps: List[RouteStep] = []
            instructions = r.get("guidance", {}).get("instructions", [])
            sharp_turns = 0
            for i, inst in enumerate(instructions):
                msg = inst.get("combinedMessage") or inst.get("message") or "Continue"
                street = inst.get("street") or ""
                offset_m = float(inst.get("routeOffsetInMeters", 0.0))
                next_offset = float(instructions[i + 1].get("routeOffsetInMeters", dist_m)) if i + 1 < len(instructions) else dist_m
                step_dist = max(0.0, round(next_offset - offset_m, 1))

                time_s = float(inst.get("travelTimeInSeconds", 0.0))
                next_time = float(instructions[i + 1].get("travelTimeInSeconds", dur_s)) if i + 1 < len(instructions) else dur_s
                step_dur = max(0.0, round(next_time - time_s, 1))

                maneuver = (inst.get("maneuver") or "").lower()
                if any(k in maneuver for k in ["sharp", "uturn", "roundabout"]):
                    sharp_turns += 1

                steps.append(
                    RouteStep(
                        instruction=msg,
                        distance_meters=step_dist,
                        duration_seconds=step_dur,
                        name=street,
                    )
                )

            # Build REAL traffic segments from TomTom's `sections`
            sections = [s for s in r.get("sections", []) if s.get("sectionType") == "TRAFFIC"]
            traffic_segments = self._build_real_traffic_segments(coords, sections)

            # Determine overall traffic level from real delay ratio
            delay_ratio = delay_s / max(no_traffic_s, 1.0)
            has_closure = any(s.get("simpleCategory") == "ROAD_CLOSURE" for s in sections)
            if has_closure or delay_ratio > 0.30 or delay_m >= 5.0:
                traffic_level = "heavy"
            elif delay_ratio > 0.10 or delay_m >= 1.5:
                traffic_level = "moderate"
            else:
                traffic_level = "normal"

            # Route summary label from major street names
            major_streets = []
            for st in steps:
                if st.name and st.name not in major_streets and len(major_streets) < 2:
                    major_streets.append(st.name)
            route_summary = f"Via {', '.join(major_streets)}" if major_streets else f"TomTom Traffic Route {idx + 1}"

            # Maneuverability score from real turn geometry
            turn_penalty = 8 if vehicle_mode == "fire_service" else 5
            maneuver_score = max(40, min(100, 100 - (sharp_turns * turn_penalty)))

            warnings = []
            if has_closure:
                warnings.append("LIVE CLOSURE: TomTom reports a road closure along this route.")
            elif delay_m > 0:
                warnings.append(f"Live TomTom Traffic Delay: +{delay_m} min (Normal free-flow: {no_traffic_m} min).")
            if vehicle_mode == "fire_service":
                warnings.append("Verify heavy fire-tender turning clearance on local junctions.")

            alternatives.append(
                RouteAlternative(
                    route_index=idx,
                    summary=route_summary,
                    distance_km=dist_km,
                    duration_minutes=dur_m,
                    duration_seconds=dur_s,
                    duration_type="traffic_adjusted",
                    traffic_level=traffic_level,
                    traffic_delay_minutes=delay_m,
                    is_recommended=(idx == 0),
                    recommendation_reason=None,
                    geometry={"type": "LineString", "coordinates": coords},
                    steps=steps,
                    traffic_segments=traffic_segments,
                    corridor_analytics=CorridorAnalytics(
                        maneuverability_score=maneuver_score,
                        sharp_turns_count=sharp_turns,
                        no_traffic_duration_minutes=no_traffic_m,
                        live_traffic_delay_minutes=delay_m,
                        incident_warnings_count=len(sections),
                        is_blocked_by_closure=has_closure,
                    ),
                    warnings=warnings,
                )
            )

        return alternatives

    def _build_real_traffic_segments(
        self, coords: list[list[float]], sections: list[dict[str, Any]]
    ) -> List[RouteTrafficSegment]:
        """
        Maps TomTom's exact `startPointIndex`..`endPointIndex` traffic sections onto
        color-coded GeoJSON segments (Green = free flow, Amber = slow/delay, Red = jam/closure).
        """
        if not coords or len(coords) < 2:
            return []

        if not sections:
            return [
                RouteTrafficSegment(
                    coordinates=coords,
                    traffic_level="normal",
                    color="#10B981",
                )
            ]

        sorted_sections = sorted(sections, key=lambda s: int(s.get("startPointIndex", 0)))
        segments: List[RouteTrafficSegment] = []
        cursor = 0
        max_idx = len(coords) - 1

        for sec in sorted_sections:
            start = max(cursor, min(int(sec.get("startPointIndex", 0)), max_idx))
            end = max(start, min(int(sec.get("endPointIndex", start)), max_idx))

            # Fill any preceding normal free-flow stretch
            if start > cursor:
                normal_slice = coords[cursor : start + 1]
                if len(normal_slice) >= 2:
                    segments.append(
                        RouteTrafficSegment(
                            coordinates=normal_slice,
                            traffic_level="normal",
                            color="#10B981",
                        )
                    )

            # Add the actual TomTom traffic section
            if end > start:
                sec_slice = coords[start : end + 1]
                cat = (sec.get("simpleCategory") or "").upper()
                mag = int(sec.get("magnitudeOfDelay", 1))
                speed = sec.get("effectiveSpeedInKmh")
                delay_s = int(sec.get("delayInSeconds", 0))

                if cat in ("JAM", "ROAD_CLOSURE") or mag >= 3:
                    level = "heavy"
                    color = "#EF4444"
                else:
                    level = "moderate"
                    color = "#F59E0B"

                if len(sec_slice) >= 2:
                    segments.append(
                        RouteTrafficSegment(
                            coordinates=sec_slice,
                            traffic_level=level,
                            color=color,
                            speed_kmh=float(speed) if speed is not None else None,
                            delay_seconds=delay_s,
                        )
                    )
                cursor = end

        # Remaining free-flow stretch to destination
        if cursor < max_idx:
            tail_slice = coords[cursor:]
            if len(tail_slice) >= 2:
                segments.append(
                    RouteTrafficSegment(
                        coordinates=tail_slice,
                        traffic_level="normal",
                        color="#10B981",
                    )
                )

        return segments

    async def get_traffic_flow(self, lat: float, lon: float) -> Dict[str, Any]:
        """Retrieves real-time traffic flow segment data for a coordinate."""
        if not self.is_enabled:
            return {
                "status": "not_configured",
                "traffic_available": False,
                "message": "TomTom Traffic API key is not configured in backend environment.",
                "provider": "TomTom Traffic",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }

        url = f"{self.base_url}/4/flowSegmentData/relative0/10/json"
        params = {
            "point": f"{lat},{lon}",
            "unit": "KMPH",
            "key": self.api_key,
        }

        try:
            async with httpx.AsyncClient(timeout=6.0) as client:
                res = await client.get(url, params=params)
                if res.status_code == 200:
                    data = res.json()
                    flow = data.get("flowSegmentData", {})
                    current_speed = flow.get("currentSpeed", 0)
                    free_flow_speed = flow.get("freeFlowSpeed", 1)
                    congestion_ratio = round(max(0.0, 1.0 - (current_speed / max(free_flow_speed, 1))), 2)

                    return {
                        "status": "active",
                        "traffic_available": True,
                        "current_speed_kmh": current_speed,
                        "free_flow_speed_kmh": free_flow_speed,
                        "congestion_ratio": congestion_ratio,
                        "confidence": flow.get("confidence", 0.0),
                        "road_closure": flow.get("roadClosure", False),
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    }
                else:
                    logger.warning("TomTom Traffic Flow HTTP %d: %s", res.status_code, res.text)
                    return {
                        "status": "error",
                        "traffic_available": False,
                        "message": f"TomTom API returned status code {res.status_code}.",
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    }
        except Exception as exc:
            logger.error("TomTom Traffic Flow connection error: %s", exc)
            return {
                "status": "error",
                "traffic_available": False,
                "message": f"TomTom API connection error: {str(exc)}",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }

    async def get_incidents_in_bbox(
        self,
        min_lat: float,
        min_lon: float,
        max_lat: float,
        max_lon: float,
    ) -> Dict[str, Any]:
        """
        Retrieves real-time traffic incidents (accidents, road closures, jams)
        within the Bengaluru bounding box, normalized for clean map rendering.
        """
        if not self.is_enabled:
            return {
                "status": "not_configured",
                "traffic_available": False,
                "message": "TomTom Traffic API key is not configured.",
                "incidents": [],
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }

        url = f"{self.base_url}/5/incidentDetails"
        params = {
            "bbox": f"{min_lon},{min_lat},{max_lon},{max_lat}",
            "fields": "{incidents{type,geometry{type,coordinates},properties{iconCategory,magnitudeOfDelay,events{description,code}}}}",
            "language": "en-GB",
            "key": self.api_key,
        }

        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                res = await client.get(url, params=params)
                if res.status_code == 200:
                    data = res.json()
                    raw_incidents = data.get("incidents", [])
                    parsed_incidents = []

                    for inc in raw_incidents:
                        props = inc.get("properties", {})
                        mag = int(props.get("magnitudeOfDelay", 0))
                        icon_cat = int(props.get("iconCategory", 0))
                        events = props.get("events", [])
                        desc = events[0].get("description", "Traffic Incident") if events else "Traffic Incident"

                        # Extract representative [lat, lon] point
                        geom = inc.get("geometry", {})
                        coords = geom.get("coordinates", [])
                        lat, lon = None, None
                        if geom.get("type") == "Point" and len(coords) >= 2:
                            lon, lat = coords[0], coords[1]
                        elif geom.get("type") == "LineString" and len(coords) >= 1 and len(coords[0]) >= 2:
                            mid = coords[len(coords) // 2]
                            lon, lat = mid[0], mid[1]

                        if lat is not None and lon is not None and (mag >= 2 or icon_cat in (1, 7, 8)):
                            parsed_incidents.append({
                                "lat": lat,
                                "lon": lon,
                                "description": desc,
                                "magnitude": mag,
                                "category": icon_cat,
                                "is_closure": icon_cat == 8 or "closed" in desc.lower(),
                            })

                    # Sort by severity (closures & major delays first) and cap to 30 for clean UI
                    parsed_incidents.sort(key=lambda x: (x["is_closure"], x["magnitude"]), reverse=True)
                    parsed_incidents = parsed_incidents[:30]

                    return {
                        "status": "active",
                        "traffic_available": True,
                        "incidents_count": len(parsed_incidents),
                        "incidents": parsed_incidents,
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    }
                else:
                    return {
                        "status": "error",
                        "traffic_available": False,
                        "message": f"TomTom API returned {res.status_code}",
                        "incidents": [],
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    }
        except Exception as exc:
            return {
                "status": "error",
                "traffic_available": False,
                "message": str(exc),
                "incidents": [],
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }

tomtom_service = TomTomTrafficService()
