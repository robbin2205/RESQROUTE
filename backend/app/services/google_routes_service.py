import logging
from typing import List, Optional
import httpx

from app.schemas.routing import RouteAlternative
from app.config import settings

logger = logging.getLogger(__name__)

class GoogleRoutesService:
    def __init__(self):
        self.api_key = settings.GOOGLE_MAPS_API_KEY.strip()
        self.is_enabled = bool(settings.ENABLE_GOOGLE_ROUTES and self.api_key and self.api_key != "YOUR_GOOGLE_MAPS_API_KEY_HERE")
        self.endpoint = "https://routes.googleapis.com/directions/v2:computeRoutes"

    def is_configured(self) -> bool:
        return self.is_enabled

    async def get_routes(
        self,
        origin_lat: float,
        origin_lng: float,
        dest_lat: float,
        dest_lng: float,
        vehicle_mode: str = "ambulance",
    ) -> List[RouteAlternative]:
        """
        Calculates traffic-aware routes using Google Routes API if configured.
        """
        if not self.is_enabled:
            return []

        headers = {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": self.api_key,
            "X-Goog-FieldMask": (
                "routes.duration,routes.distanceMeters,routes.description,"
                "routes.polyline.encodedPolyline,routes.travelAdvisory.speedReadingIntervals"
            ),
        }

        body = {
            "origin": {
                "location": {"latLng": {"latitude": origin_lat, "longitude": origin_lng}}
            },
            "destination": {
                "location": {"latLng": {"latitude": dest_lat, "longitude": dest_lng}}
            },
            "travelMode": "DRIVE",
            "routingPreference": "TRAFFIC_AWARE",
            "computeAlternativeRoutes": True,
        }

        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                res = await client.post(self.endpoint, headers=headers, json=body)
                if res.status_code == 200:
                    data = res.json()
                    routes = data.get("routes", [])
                    return self._parse_google_routes(routes, vehicle_mode)
                else:
                    logger.warning("Google Routes API HTTP %d: %s", res.status_code, res.text)
        except Exception as exc:
            logger.error("Google Routes API connection error: %s", exc)

        return []

    def _parse_google_routes(self, routes: list, vehicle_mode: str) -> List[RouteAlternative]:
        alternatives: List[RouteAlternative] = []
        for idx, r in enumerate(routes):
            dist_meters = r.get("distanceMeters", 0)
            dist_km = round(dist_meters / 1000.0, 2)
            dur_str = r.get("duration", "0s").replace("s", "")
            try:
                dur_seconds = float(dur_str)
            except ValueError:
                dur_seconds = 0.0
            dur_minutes = round(dur_seconds / 60.0, 1)

            # Note: For production decode polyline into coordinates
            # GeoJSON geometry placeholder representation
            encoded_poly = r.get("polyline", {}).get("encodedPolyline", "")
            
            alternatives.append(
                RouteAlternative(
                    route_index=idx,
                    summary=r.get("description") or f"Google Route {idx + 1}",
                    distance_km=dist_km,
                    duration_minutes=dur_minutes,
                    duration_seconds=dur_seconds,
                    duration_type="traffic_adjusted",
                    traffic_level="moderate",
                    is_recommended=(idx == 0),
                    recommendation_reason="Fastest traffic-aware route computed by Google Routes." if idx == 0 else None,
                    geometry={"type": "LineString", "coordinates": []},
                    warnings=["Traffic-aware duration provided by Google Routes API."],
                )
            )
        return alternatives

google_routes_service = GoogleRoutesService()

