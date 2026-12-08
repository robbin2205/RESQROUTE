from typing import Optional
from sqlalchemy.orm import Session

from app.schemas.routing import TriageDiversion
from app.services.facility_service import get_nearby_facilities

def find_triage_diversion(
    db: Session,
    origin_lat: float,
    origin_lng: float,
    dest_lat: float,
    dest_lng: float,
    vehicle_mode: str,
) -> Optional[TriageDiversion]:
    """
    When all direct routes to the primary destination are blocked by live road closures,
    finds the next nearest verified facility of the appropriate type.
    """
    target_type = "hospital" if vehicle_mode == "ambulance" else "fire_station"
    nearby = get_nearby_facilities(
        db=db,
        lat=origin_lat,
        lon=origin_lng,
        facility_type=target_type,
        max_radius_km=30.0,
        limit=10,
    )

    for f in nearby:
        if abs(f.latitude - dest_lat) < 0.003 and abs(f.longitude - dest_lng) < 0.003:
            continue
        return TriageDiversion(
            facility_id=f.id,
            facility_name=f.facility_name,
            facility_type=f.facility_type,
            latitude=f.latitude,
            longitude=f.longitude,
            distance_km=f.distance_km or 0.0,
            reason=(
                "Primary corridor closed. Auto-triaged to next nearest verified "
                f"{target_type.replace('_', ' ')} ({f.distance_km:.1f} km away)."
            ),
        )

    return None

def find_second_closest_hospital(
    db: Session,
    origin_lat: float,
    origin_lng: float,
    exclude_dest_lat: float,
    exclude_dest_lng: float,
) -> Optional[TriageDiversion]:
    """
    Finds the hospital 2nd closest to the driver's current location (excluding the
    primary hospital whose short access roads are blocked).
    """
    nearby = get_nearby_facilities(
        db=db,
        lat=origin_lat,
        lon=origin_lng,
        facility_type="hospital",
        max_radius_km=40.0,
        limit=15,
    )
    if not nearby:
        return None

    def is_excluded(f) -> bool:
        return abs(f.latitude - exclude_dest_lat) < 0.003 and abs(f.longitude - exclude_dest_lng) < 0.003

    # Prefer the 2nd closest hospital (index 1); if index 1 is the excluded target, take index 2 or 0
    candidate = None
    if len(nearby) >= 2 and not is_excluded(nearby[1]):
        candidate = nearby[1]
    else:
        non_excluded = [f for f in nearby if not is_excluded(f)]
        if non_excluded:
            candidate = non_excluded[1] if len(non_excluded) >= 2 else non_excluded[0]

    if not candidate:
        return None

    return TriageDiversion(
        facility_id=candidate.id,
        facility_name=candidate.facility_name,
        facility_type=candidate.facility_type,
        latitude=candidate.latitude,
        longitude=candidate.longitude,
        distance_km=candidate.distance_km or 0.0,
        reason=(
            f"2nd closest hospital from current location ({candidate.distance_km:.1f} km away) "
            "— faster than the only remaining longest detour."
        ),
    )
