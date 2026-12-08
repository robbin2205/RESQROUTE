from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.routing import (
    RouteRequest,
    RouteResponse,
    DeviationCheckRequest,
    DeviationCheckResponse,
)
from app.services.route_comparison_service import route_comparison_service
from app.utils.distance import min_distance_to_linestring_meters

router = APIRouter(prefix="/routes", tags=["Routing"])

@router.post("", response_model=RouteResponse)
async def calculate_routes(req: RouteRequest, db: Session = Depends(get_db)):
    """
    Computes live traffic-aware emergency routes (TomTom Routing API when configured,
    OSRM baseline fallback otherwise) with real turn-by-turn guidance and Auto-Triage
    diversion if all routes are closed.
    """
    try:
        response = await route_comparison_service.compute_and_compare_routes(
            origin_lat=req.origin_lat,
            origin_lng=req.origin_lng,
            dest_lat=req.destination_lat,
            dest_lng=req.destination_lng,
            vehicle_mode=req.vehicle_mode,
            preferred_provider=req.preferred_provider,
            simulate_short_road_blocks=req.simulate_short_road_blocks,
            destination_label=req.destination_label,
            db=db,
        )
        return response
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Route calculation failed: {str(exc)}")

@router.post("/deviation-check", response_model=DeviationCheckResponse)
def check_route_deviation(req: DeviationCheckRequest):
    """
    Calculates distance between driver's current coordinates and active route polyline.
    Flags deviation if distance exceeds the specified threshold (e.g. 100 meters).
    """
    coordinates = req.route_geometry.get("coordinates", [])
    if not coordinates:
        return DeviationCheckResponse(
            is_deviated=False,
            distance_from_route_meters=0.0,
            threshold_meters=req.threshold_meters,
            message="No route coordinates provided for deviation analysis.",
        )

    dist_meters = min_distance_to_linestring_meters(
        lat=req.current_lat,
        lon=req.current_lng,
        coordinates=coordinates,
    )

    is_deviated = dist_meters > req.threshold_meters
    message = (
        f"Vehicle has deviated {dist_meters:.1f}m from route (threshold {req.threshold_meters}m)."
        if is_deviated
        else f"On track ({dist_meters:.1f}m from route line)."
    )

    return DeviationCheckResponse(
        is_deviated=is_deviated,
        distance_from_route_meters=dist_meters,
        threshold_meters=req.threshold_meters,
        message=message,
    )
