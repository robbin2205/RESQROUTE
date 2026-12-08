from typing import Optional
from pydantic import BaseModel, ConfigDict, Field

class FacilityBase(BaseModel):
    facility_name: str
    facility_type: str = Field(description="hospital, fire_station, or ambulance_station")
    latitude: float
    longitude: float
    address: Optional[str] = None
    phone_number: Optional[str] = None
    source: str = "OpenStreetMap"
    source_url: Optional[str] = None
    verification_status: str = "Partially Verified"  # 'Unverified', 'Partially Verified', 'Verified'
    last_verified_date: Optional[str] = None
    confidence_level: str = "Medium"  # 'High', 'Medium', 'Low'
    additional_notes: Optional[str] = None

class FacilityCreate(FacilityBase):
    pass

class FacilityResponse(FacilityBase):
    id: int
    distance_km: Optional[float] = None

    model_config = ConfigDict(from_attributes=True)

class FacilityListResponse(BaseModel):
    total: int
    facilities: list[FacilityResponse]
    source_summary: dict[str, int] = Field(default_factory=dict)

