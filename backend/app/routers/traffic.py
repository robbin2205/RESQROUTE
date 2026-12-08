import time
from typing import Optional, Dict
from fastapi import APIRouter, Query, Response
import httpx

from app.services.tomtom_service import tomtom_service
from app.services.google_routes_service import google_routes_service
from app.config import settings

router = APIRouter(prefix="/traffic", tags=["Traffic"])

# Transparent 1x1 PNG fallback
TRANSPARENT_1X1_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4"
    b"\x00\x00\x00\nIDATx\x9cc\x00\x01\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
)

# In-memory tile cache: { tile_key: (timestamp, image_bytes) }
_TILE_CACHE: Dict[str, tuple[float, bytes]] = {}
_CACHE_TTL_SECONDS = 45.0  # 45 seconds cache to balance real-time freshness and rate limits

# Well-known Bengaluru high-traffic corridors and choke points
BENGALURU_HOTSPOTS = [
    {"id": "silk_board", "name": "Central Silk Board Junction", "lat": 12.9172, "lon": 77.6228, "corridor": "Hosur Road / Outer Ring Road"},
    {"id": "hebbal", "name": "Hebbal Flyover Junction", "lat": 13.0358, "lon": 77.5970, "corridor": "Airport Highway NH 44 / ORR"},
    {"id": "kr_puram", "name": "Tin Factory / KR Puram", "lat": 12.9984, "lon": 77.6749, "corridor": "Old Madras Road / Whitefield Entrance"},
    {"id": "marathahalli", "name": "Marathahalli Bridge Junction", "lat": 12.9569, "lon": 77.7011, "corridor": "Outer Ring Road IT Corridor"},
    {"id": "goraguntepalya", "name": "Goraguntepalya Junction", "lat": 13.0287, "lon": 77.5407, "corridor": "Tumkur Road NH 48"},
    {"id": "sony_world", "name": "Sony World Junction", "lat": 12.9345, "lon": 77.6265, "corridor": "Koramangala 80 Feet Road"},
    {"id": "richmond", "name": "Richmond Circle", "lat": 12.9648, "lon": 77.5982, "corridor": "Central Business District Hub"},
    {"id": "dairy_circle", "name": "Dairy Circle", "lat": 12.9366, "lon": 77.5998, "corridor": "Bannerghatta Road Corridor"},
]

@router.get("/status")
def get_traffic_status():
    """Returns safe configuration status for traffic and routing providers."""
    tomtom_configured = tomtom_service.is_configured()
    google_configured = google_routes_service.is_configured()

    return {
        "providers": {
            "tomtom": {
                "name": "TomTom Traffic API",
                "configured": tomtom_configured,
                "enabled_in_env": settings.ENABLE_TOMTOM,
                "capabilities": ["real_time_flow", "incident_details", "congestion_ratios", "traffic_tiles"],
            },
            "google_routes": {
                "name": "Google Routes API",
                "configured": google_configured,
                "enabled_in_env": settings.ENABLE_GOOGLE_ROUTES,
                "capabilities": ["traffic_aware_routing", "turn_by_turn"],
            },
            "osrm": {
                "name": "OSRM Routing Engine",
                "configured": True,
                "status": "active",
                "capabilities": ["baseline_road_graph", "route_geometry", "alternatives"],
            },
        },
        "active_traffic_provider": "TomTom Traffic" if tomtom_configured else ("Google Routes" if google_configured else "None (Baseline Only)"),
        "traffic_refresh_interval_ms": settings.TRAFFIC_REFRESH_INTERVAL,
        "academic_notice": (
            "Live traffic feeds require an active TomTom or Google Maps API key. "
            "Without an active key, ResQRoute operates with verified baseline road graph routing."
        ),
    }

@router.get("/tile/{z}/{x}/{y}.png")
async def get_traffic_tile(z: int, x: int, y: int):
    """
    Proxies TomTom Traffic Flow raster overlay tiles securely.
    Shows Google Maps-style live green, yellow, orange, and red road congestion.
    """
    if not tomtom_service.is_configured():
        return Response(content=TRANSPARENT_1X1_PNG, media_type="image/png")

    cache_key = f"{z}_{x}_{y}"
    now = time.time()

    # Check in-memory cache
    if cache_key in _TILE_CACHE:
        cached_time, cached_bytes = _TILE_CACHE[cache_key]
        if now - cached_time < _CACHE_TTL_SECONDS:
            return Response(content=cached_bytes, media_type="image/png")

    url = f"https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png"
    params = {"key": settings.TOMTOM_API_KEY}

    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            res = await client.get(url, params=params)
            if res.status_code == 200 and len(res.content) > 0:
                _TILE_CACHE[cache_key] = (now, res.content)
                # Cap cache size to 400 tiles
                if len(_TILE_CACHE) > 400:
                    oldest_keys = sorted(_TILE_CACHE.keys(), key=lambda k: _TILE_CACHE[k][0])[:100]
                    for k in oldest_keys:
                        _TILE_CACHE.pop(k, None)
                return Response(content=res.content, media_type="image/png")
    except Exception:
        pass

    return Response(content=TRANSPARENT_1X1_PNG, media_type="image/png")

@router.get("/hotspots")
async def get_traffic_hotspots():
    """
    Returns live traffic flow data for prominent Bengaluru congestion bottlenecks.
    """
    results = []
    if not tomtom_service.is_configured():
        # Fallback baseline hotspot approximations
        for h in BENGALURU_HOTSPOTS:
            results.append({
                **h,
                "status": "baseline",
                "traffic_level": "moderate",
                "color": "#F59E0B",
                "current_speed_kmh": 22,
                "free_flow_speed_kmh": 35,
                "congestion_ratio": 0.37,
                "delay_minutes": 3.5,
            })
        return {"hotspots": results, "source": "Baseline Urban Approximation"}

    for h in BENGALURU_HOTSPOTS:
        flow = await tomtom_service.get_traffic_flow(h["lat"], h["lon"])
        if flow.get("traffic_available"):
            cong = flow.get("congestion_ratio", 0.0)
            if cong > 0.45:
                level = "heavy"
                color = "#EF4444"
                delay = 6.5
            elif cong > 0.18:
                level = "moderate"
                color = "#F59E0B"
                delay = 3.0
            else:
                level = "normal"
                color = "#10B981"
                delay = 0.5

            results.append({
                **h,
                "status": "live",
                "traffic_level": level,
                "color": color,
                "current_speed_kmh": flow.get("current_speed_kmh", 25),
                "free_flow_speed_kmh": flow.get("free_flow_speed_kmh", 40),
                "congestion_ratio": cong,
                "delay_minutes": delay,
            })
        else:
            results.append({
                **h,
                "status": "offline",
                "traffic_level": "moderate",
                "color": "#F59E0B",
                "current_speed_kmh": 20,
                "free_flow_speed_kmh": 35,
                "congestion_ratio": 0.35,
                "delay_minutes": 2.5,
            })

    return {"hotspots": results, "source": "TomTom Live Telemetry Feed"}

@router.get("/flow")
async def get_traffic_flow(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
):
    """Retrieve real-time traffic flow speed and congestion for a coordinate."""
    return await tomtom_service.get_traffic_flow(lat, lon)

@router.get("/incidents")
async def get_traffic_incidents(
    min_lat: float = Query(12.70, ge=-90.0, le=90.0),
    min_lon: float = Query(77.30, ge=-180.0, le=180.0),
    max_lat: float = Query(13.25, ge=-90.0, le=90.0),
    max_lon: float = Query(77.95, ge=-180.0, le=180.0),
):
    """Retrieve real-time traffic incidents in the Bengaluru bounding box."""
    return await tomtom_service.get_incidents_in_bbox(min_lat, min_lon, max_lat, max_lon)
