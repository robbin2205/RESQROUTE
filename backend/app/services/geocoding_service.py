import logging
import re
from typing import Any, Dict, List
from urllib.parse import quote
import httpx

from app.utils.validators import sanitize_search_query
from app.config import settings

logger = logging.getLogger(__name__)

BENGALURU_PRESET_LOCALITIES = [
    {"name": "Kempegowda Bus Station (Majestic)", "lat": 12.9772, "lng": 77.5724, "type": "transit_hub", "address": "Majestic, Bengaluru 560009"},
    {"name": "Indiranagar (100 Feet Road)", "lat": 12.9784, "lng": 77.6408, "type": "commercial", "address": "100 Feet Rd, Indiranagar, Bengaluru 560038"},
    {"name": "Koramangala (Sony World Junction)", "lat": 12.9345, "lng": 77.6265, "type": "junction", "address": "80 Feet Rd, Koramangala 4th Block, Bengaluru 560034"},
    {"name": "Whitefield (ITPB / ITPL)", "lat": 12.9860, "lng": 77.7310, "type": "tech_park", "address": "ITPB Main Rd, Whitefield, Bengaluru 560066"},
    {"name": "Electronic City Phase 1", "lat": 12.8452, "lng": 77.6602, "type": "industrial", "address": "Hosur Rd, Electronic City, Bengaluru 560100"},
    {"name": "Jayanagar 4th Block Complex", "lat": 12.9299, "lng": 77.5826, "type": "commercial", "address": "9th Main Rd, 4th Block, Jayanagar, Bengaluru 560011"},
    {"name": "Malleswaram 8th Cross", "lat": 12.9982, "lng": 77.5704, "type": "market", "address": "Sampige Rd, Malleswaram, Bengaluru 560003"},
    {"name": "Hebbal Flyover Junction", "lat": 13.0358, "lng": 77.5970, "type": "junction", "address": "Outer Ring Rd, Hebbal, Bengaluru 560024"},
    {"name": "MG Road Metro Station", "lat": 12.9754, "lng": 77.6068, "type": "transit_hub", "address": "Mahatma Gandhi Rd, Bengaluru 560001"},
    {"name": "Banashankari BDA Complex", "lat": 12.9254, "lng": 77.5670, "type": "civic", "address": "Kanaka Pura Rd, Banashankari, Bengaluru 560070"},
    {"name": "Marathahalli Bridge Junction", "lat": 12.9569, "lng": 77.7011, "type": "junction", "address": "Varthur Rd / Outer Ring Rd, Marathahalli, Bengaluru 560037"},
    {"name": "BTM Layout 2nd Stage", "lat": 12.9166, "lng": 77.6101, "type": "residential", "address": "Outer Ring Rd, BTM 2nd Stage, Bengaluru 560076"},
    {"name": "Rajajinagar Metro Station", "lat": 12.9903, "lng": 77.5524, "type": "transit_hub", "address": "Dr Rajkumar Rd, Rajajinagar, Bengaluru 560010"},
    {"name": "Silk Board Junction", "lat": 12.9172, "lng": 77.6228, "type": "traffic_hotspot", "address": "Hosur Rd, Madiwala, Bengaluru 560068"},
]

LAT_LNG_PATTERN = re.compile(r"^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$")

class GeocodingService:
    def __init__(self):
        self.nominatim_url = "https://nominatim.openstreetmap.org/search"
        self.tomtom_search_url = "https://api.tomtom.com/search/2/search"
        self.headers = {"User-Agent": "ResQRoute-Emergency-Navigator/1.0 (academic prototype)"}
        self.tomtom_key = settings.TOMTOM_API_KEY.strip()
        self.tomtom_enabled = bool(
            settings.ENABLE_TOMTOM
            and self.tomtom_key
            and self.tomtom_key != "YOUR_TOMTOM_API_KEY_HERE"
        )

    async def search(self, query: str) -> List[Dict[str, Any]]:
        cleaned = sanitize_search_query(query)
        if not cleaned:
            return []

        matches: List[Dict[str, Any]] = []

        # 0. Support direct "lat, lng" coordinate input (e.g., pasted from Google Maps)
        coord_match = LAT_LNG_PATTERN.match(cleaned)
        if coord_match:
            lat = float(coord_match.group(1))
            lon = float(coord_match.group(2))
            if -90 <= lat <= 90 and -180 <= lon <= 180:
                matches.append({
                    "place_id": f"coord_{lat}_{lon}",
                    "display_name": f"Exact Coordinates ({lat:.5f}, {lon:.5f})",
                    "lat": lat,
                    "lon": lon,
                    "type": "coordinates",
                    "source": "Direct GPS Coordinates",
                })
                return matches

        # 1. TomTom Fuzzy Address & POI Search (High accuracy for Indian home/street addresses & PIN codes)
        if self.tomtom_enabled:
            try:
                encoded_query = quote(cleaned)
                url = f"{self.tomtom_search_url}/{encoded_query}.json"
                params = {
                    "key": self.tomtom_key,
                    "countrySet": "IN",
                    "lat": 12.9716,
                    "lon": 77.5946,
                    "radius": 65000,  # 65km greater Bengaluru region bias
                    "limit": 6,
                    "typeahead": "true",
                    "language": "en-GB",
                }
                async with httpx.AsyncClient(timeout=5.0) as client:
                    res = await client.get(url, params=params)
                    if res.status_code == 200:
                        data = res.json()
                        for item in data.get("results", []):
                            pos = item.get("position", {})
                            addr = item.get("address", {})
                            poi = item.get("poi", {})
                            lat = pos.get("lat")
                            lon = pos.get("lon")
                            if lat is None or lon is None:
                                continue

                            freeform = addr.get("freeformAddress") or cleaned
                            name = poi.get("name")
                            display_name = f"{name}, {freeform}" if name and name not in freeform else freeform

                            matches.append({
                                "place_id": f"tt_{item.get('id', f'{lat}_{lon}')}",
                                "display_name": display_name,
                                "lat": float(lat),
                                "lon": float(lon),
                                "type": item.get("type", "Address"),
                                "source": "TomTom Address Search",
                            })
            except Exception as exc:
                logger.warning("TomTom Search API failed (%s). Falling back to Nominatim.", exc)

        # 2. Check local Bengaluru presets for common hubs
        q_lower = cleaned.lower()
        for loc in BENGALURU_PRESET_LOCALITIES:
            if q_lower in loc["name"].lower() or q_lower in loc["address"].lower():
                if not any(abs(m["lat"] - loc["lat"]) < 0.001 and abs(m["lon"] - loc["lng"]) < 0.001 for m in matches):
                    matches.append({
                        "place_id": f"preset_{loc['name'][:10]}",
                        "display_name": f"{loc['name']}, {loc['address']}",
                        "lat": loc["lat"],
                        "lon": loc["lng"],
                        "type": loc["type"],
                        "source": "Bengaluru Locality Directory",
                    })

        # 3. Fallback / Supplement via OpenStreetMap Nominatim if we have fewer than 4 results
        if len(matches) < 4:
            try:
                nominatim_q = cleaned if "bengaluru" in q_lower or "bangalore" in q_lower else f"{cleaned}, Bengaluru, Karnataka, India"
                params = {
                    "q": nominatim_q,
                    "format": "json",
                    "addressdetails": 1,
                    "limit": 5,
                    "viewbox": "77.25,13.30,78.00,12.70",
                    "bounded": 1,
                }
                async with httpx.AsyncClient(timeout=4.0) as client:
                    res = await client.get(self.nominatim_url, params=params, headers=self.headers)
                    if res.status_code == 200:
                        items = res.json()
                        for it in items:
                            lat = float(it["lat"])
                            lon = float(it["lon"])
                            if not any(abs(m["lat"] - lat) < 0.0008 and abs(m["lon"] - lon) < 0.0008 for m in matches):
                                matches.append({
                                    "place_id": str(it.get("place_id")),
                                    "display_name": it.get("display_name", cleaned),
                                    "lat": lat,
                                    "lon": lon,
                                    "type": it.get("type", "address"),
                                    "source": "OpenStreetMap Nominatim",
                                })
            except Exception as exc:
                logger.warning("Nominatim geocoding failed or timed out: %s", exc)

        return matches[:8]

geocoding_service = GeocodingService()
