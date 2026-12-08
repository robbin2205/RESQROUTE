import { RouteAlternative, VehicleMode } from './route';

export interface DemoLocation {
  name: string;
  latitude: number;
  longitude: number;
}

export interface NavigationState {
  isNavigating: boolean;
  activeRoute: RouteAlternative | null;
  currentStepIndex: number;
  remainingDistanceKm: number;
  remainingDurationMin: number;
  etaTimeFormatted: string;
  hasDeviated: boolean;
  deviationDistanceMeters: number;
  isRecalculating: boolean;
}

export interface TrafficProviderInfo {
  name: string;
  configured: boolean;
  enabled_in_env?: boolean;
  capabilities: string[];
}

export interface TrafficStatusResponse {
  providers: {
    tomtom: TrafficProviderInfo;
    google_routes: TrafficProviderInfo;
    osrm: TrafficProviderInfo;
  };
  active_traffic_provider: string;
  traffic_refresh_interval_ms: number;
  academic_notice: string;
}

