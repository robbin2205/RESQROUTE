from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.facility import FacilityCreate, FacilityResponse, FacilityListResponse
from app.services.facility_service import (
    get_facilities,
    get_facility_by_id,
    get_nearby_facilities,
    create_facility,
    sync_from_overpass,
)

router = APIRouter(prefix="/facilities", tags=["Facilities"])

@router.get("", response_model=FacilityListResponse)
def list_facilities(
    type: Optional[str] = Query(None, description="hospital, fire_station, or ambulance_station"),
    verification_status: Optional[str] = Query(None, description="Verified, Partially Verified, Unverified"),
    limit: int = Query(150, ge=1, le=250),
    db: Session = Depends(get_db),
):
    """Retrieve emergency facilities with optional filtering."""
    items = get_facilities(db, facility_type=type, verification_status=verification_status, limit=limit)
    
    # Compute source summary for academic transparency
    summary = {}
    for f in items:
        summary[f.source] = summary.get(f.source, 0) + 1

    facilities_resp = [FacilityResponse.model_validate(f) for f in items]
    return FacilityListResponse(
        total=len(facilities_resp),
        facilities=facilities_resp,
        source_summary=summary,
    )

@router.get("/nearby", response_model=list[FacilityResponse])
def nearby_facilities(
    lat: float = Query(..., ge=-90.0, le=90.0, description="Driver latitude"),
    lon: float = Query(..., ge=-180.0, le=180.0, description="Driver longitude"),
    type: Optional[str] = Query(None, description="hospital, fire_station, or ambulance_station"),
    radius: float = Query(25.0, ge=1.0, le=100.0, description="Search radius in kilometres"),
    limit: int = Query(25, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Retrieve emergency facilities sorted by geographical distance from the driver."""
    return get_nearby_facilities(
        db, lat=lat, lon=lon, facility_type=type, max_radius_km=radius, limit=limit
    )

@router.get("/{facility_id}", response_model=FacilityResponse)
def facility_detail(facility_id: int, db: Session = Depends(get_db)):
    """Retrieve details for a specific facility by ID."""
    facility = get_facility_by_id(db, facility_id)
    if not facility:
        raise HTTPException(status_code=404, detail=f"Facility with ID {facility_id} not found.")
    return FacilityResponse.model_validate(facility)

@router.post("", response_model=FacilityResponse, status_code=201)
def add_facility(payload: FacilityCreate, db: Session = Depends(get_db)):
    """Add a new hospital or emergency facility to the directory."""
    created = create_facility(db, payload.model_dump())
    return FacilityResponse.model_validate(created)

@router.post("/sync-overpass")
async def trigger_overpass_sync(db: Session = Depends(get_db)):
    """Academic utility to query live OpenStreetMap Overpass API for Bengaluru amenities."""
    added_count = await sync_from_overpass(db)
    return {
        "status": "success",
        "message": f"Synchronized {added_count} new facilities from Overpass API.",
        "added_count": added_count,
    }

