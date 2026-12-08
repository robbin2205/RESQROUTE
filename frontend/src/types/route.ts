export type VehicleMode = 'ambulance' | 'fire_service';

export type DurationType = 'baseline' | 'traffic_adjusted';

export type TrafficLevel = 'normal' | 'moderate' | 'heavy' | 'unknown';

export interface LatLng {
  latitude: number;
  longitude: number;
  label?: string;
}

export interface RouteStep {
  instruction: string;
  distance_meters: number;
  duration_seconds: number;
  name?: string;
}

export interface RouteTrafficSegment {
  coordinates: [number, number][]; // [[lon, lat], ...]
  traffic_level: 'normal' | 'moderate' | 'heavy';
  color: string; // '#10B981', '#F59E0B', '#EF4444'
  speed_kmh?: number | null;
  delay_seconds?: number;
}

export interface CorridorAnalytics {
  maneuverability_score: number;
  sharp_turns_count: number;
  no_traffic_duration_minutes: number;
  live_traffic_delay_minutes: number;
  incident_warnings_count: number;
  is_blocked_by_closure: boolean;
}

export interface TriageDiversion {
  facility_id: number;
  facility_name: string;
  facility_type: string;
  latitude: number;
  longitude: number;
  distance_km: number;
  reason: string;
}

export interface HospitalRerouteScenario {
  original_hospital_name: string;
  blocked_short_routes: RouteAlternative[];
  longest_open_route: RouteAlternative | null;
  rerouted_hospital: TriageDiversion;
  rerouted_routes: RouteAlternative[];
  time_saved_minutes: number;
  distance_saved_km: number;
  summary: string;
}

export interface RouteAlternative {
  route_index: number;
  summary: string;
  distance_km: number;
  duration_minutes: number;
  duration_seconds: number;
  duration_type: DurationType;
  traffic_level: TrafficLevel;
  traffic_delay_minutes: number;
  is_recommended: boolean;
  recommendation_reason?: string | null;
  geometry: {
    type: string;
    coordinates: [number, number][]; // [lon, lat] per GeoJSON specification
  };
  steps: RouteStep[];
  traffic_segments?: RouteTrafficSegment[];
  corridor_analytics?: CorridorAnalytics | null;
  warnings: string[];
}

export interface RouteResponse {
  provider: string;
  vehicle_mode: VehicleMode;
  origin: LatLng;
  destination: LatLng;
  routes: RouteAlternative[];
  selected_route_index: number;
  traffic_available: boolean;
  all_routes_blocked?: boolean;
  triage_diversion?: TriageDiversion | null;
  hospital_reroute_scenario?: HospitalRerouteScenario | null;
  timestamp: string;
  disclaimer: string;
}

export interface DeviationCheckResponse {
  is_deviated: boolean;
  distance_from_route_meters: number;
  threshold_meters: number;
  message: string;
}
