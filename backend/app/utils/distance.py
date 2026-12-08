import math
from typing import Sequence

EARTH_RADIUS_KM = 6371.0
EARTH_RADIUS_METERS = 6371000.0

def haversine_distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate the great circle distance between two points on Earth in kilometres."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(delta_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return round(EARTH_RADIUS_KM * c, 2)

def haversine_distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate the great circle distance between two points in meters."""
    return haversine_distance_km(lat1, lon1, lat2, lon2) * 1000.0

def _project_point_to_segment(
    plat: float, plon: float, lat1: float, lon1: float, lat2: float, lon2: float
) -> float:
    """
    Computes approximate distance in meters from (plat, plon) to segment (lat1, lon1)-(lat2, lon2)
    using equirectangular flat-earth approximation appropriate for small local segments.
    """
    # Convert degrees to meters locally centered around the segment
    avg_lat = math.radians((plat + lat1 + lat2) / 3.0)
    kx = math.cos(avg_lat) * 111320.0  # meters per deg lon
    ky = 110540.0                      # meters per deg lat

    px = plon * kx
    py = plat * ky
    x1 = lon1 * kx
    y1 = lat1 * ky
    x2 = lon2 * kx
    y2 = lat2 * ky

    dx = x2 - x1
    dy = y2 - y1

    seg_len_sq = dx * dx + dy * dy
    if seg_len_sq < 1e-6:
        return math.hypot(px - x1, py - y1)

    # Parametric projection t onto the segment [0, 1]
    t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / seg_len_sq))
    proj_x = x1 + t * dx
    proj_y = y1 + t * dy

    return math.hypot(px - proj_x, py - proj_y)

def min_distance_to_linestring_meters(
    lat: float, lon: float, coordinates: Sequence[Sequence[float]]
) -> float:
    """
    Given point (lat, lon) and a list of [lon, lat] coordinates representing a route polyline,
    find the minimum perpendicular distance in meters to any segment in the route.
    """
    if not coordinates or len(coordinates) < 2:
        if coordinates and len(coordinates) == 1:
            return haversine_distance_meters(lat, lon, coordinates[0][1], coordinates[0][0])
        return float("inf")

    min_dist = float("inf")
    for i in range(len(coordinates) - 1):
        p1 = coordinates[i]
        p2 = coordinates[i + 1]
        dist = _project_point_to_segment(
            plat=lat,
            plon=lon,
            lat1=p1[1],
            lon1=p1[0],
            lat2=p2[1],
            lon2=p2[0],
        )
        if dist < min_dist:
            min_dist = dist

    return round(min_dist, 1)

