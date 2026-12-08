from typing import Literal, Optional, Any
from pydantic import BaseModel, Field

class LatLng(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    label: Optional[str] = None

class RouteRequest(BaseModel):
    origin_lat: float = Field(..., ge=-90.0, le=90.0)
    origin_lng: float = Field(..., ge=-180.0, le=180.0)
    destination_lat: float = Field(..., ge=-90.0, le=90.0)
    destination_lng: float = Field(..., ge=-180.0, le=180.0)
    vehicle_mode: Literal["ambulance", "fire_service"] = "ambulance"
    preferred_provider: Optional[str] = None
    simulate_short_road_blocks: bool = False
    destination_label: Optional[str] = None

class RouteStep(BaseModel):
    instruction: str
    distance_meters: float
    duration_seconds: float
    name: Optional[str] = ""

class RouteTrafficSegment(BaseModel):
    coordinates: list[list[float]]  # [[lng, lat], ...]
    traffic_level: Literal["normal", "moderate", "heavy"]
    color: str  # '#10B981' (green), '#F59E0B' (amber), '#EF4444' (red)
    speed_kmh: Optional[float] = None
    delay_seconds: int = 0

class CorridorAnalytics(BaseModel):
    maneuverability_score: int
    sharp_turns_count: int
    no_traffic_duration_minutes: float
    live_traffic_delay_minutes: float
    incident_warnings_count: int = 0
    is_blocked_by_closure: bool = False

class TriageDiversion(BaseModel):
    facility_id: int
    facility_name: str
    facility_type: str
    latitude: float
    longitude: float
    distance_km: float
    reason: str

class HospitalRerouteScenario(BaseModel):
    original_hospital_name: str
    blocked_short_routes: list["RouteAlternative"] = Field(default_factory=list)
    longest_open_route: Optional["RouteAlternative"] = None
    rerouted_hospital: TriageDiversion
    rerouted_routes: list["RouteAlternative"] = Field(default_factory=list)
    time_saved_minutes: float = 0.0
    distance_saved_km: float = 0.0
    summary: str

class RouteAlternative(BaseModel):
    route_index: int
    summary: str
    distance_km: float
    duration_minutes: float
    duration_seconds: float
    duration_type: Literal["baseline", "traffic_adjusted"] = "baseline"
    traffic_level: Literal["normal", "moderate", "heavy", "unknown"] = "unknown"
    traffic_delay_minutes: float = 0.0
    is_recommended: bool = False
    recommendation_reason: Optional[str] = None
    geometry: dict[str, Any]  # GeoJSON LineString {"type": "LineString", "coordinates": [[lng, lat], ...]}
    steps: list[RouteStep] = Field(default_factory=list)
    traffic_segments: list[RouteTrafficSegment] = Field(default_factory=list)
    corridor_analytics: Optional[CorridorAnalytics] = None
    warnings: list[str] = Field(default_factory=list)

class RouteResponse(BaseModel):
    provider: str
    vehicle_mode: str
    origin: LatLng
    destination: LatLng
    routes: list[RouteAlternative]
    selected_route_index: int = 0
    traffic_available: bool = False
    all_routes_blocked: bool = False
    triage_diversion: Optional[TriageDiversion] = None
    hospital_reroute_scenario: Optional[HospitalRerouteScenario] = None
    timestamp: str
    disclaimer: str = (
        "ResQRoute is an academic prototype. Route recommendations are based on available "
        "mapping and traffic data and are not guaranteed to be suitable for emergency vehicles. "
        "Always follow official emergency-service protocols and applicable road regulations."
    )

class DeviationCheckRequest(BaseModel):
    current_lat: float
    current_lng: float
    route_geometry: dict[str, Any]
    threshold_meters: float = 100.0

class DeviationCheckResponse(BaseModel):
    is_deviated: bool
    distance_from_route_meters: float
    threshold_meters: float
    message: str
