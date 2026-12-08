import { apiClient } from './api';
import { RouteResponse, VehicleMode, DeviationCheckResponse } from '../types/route';

export const routingService = {
  async calculateRoutes(
    originLat: number,
    originLng: number,
    destLat: number,
    destLng: number,
    vehicleMode: VehicleMode = 'ambulance',
    preferredProvider?: string,
    simulateShortRoadBlocks: boolean = false,
    destinationLabel?: string
  ): Promise<RouteResponse> {
    const payload = {
      origin_lat: originLat,
      origin_lng: originLng,
      destination_lat: destLat,
      destination_lng: destLng,
      vehicle_mode: vehicleMode,
      preferred_provider: preferredProvider,
      simulate_short_road_blocks: simulateShortRoadBlocks,
      destination_label: destinationLabel,
    };

    const res = await apiClient.post<RouteResponse>('/routes', payload);
    return res.data;
  },

  async checkRouteDeviation(
    currentLat: number,
    currentLng: number,
    routeGeometry: { type: string; coordinates: [number, number][] },
    thresholdMeters: number = 100
  ): Promise<DeviationCheckResponse> {
    const payload = {
      current_lat: currentLat,
      current_lng: currentLng,
      route_geometry: routeGeometry,
      threshold_meters: thresholdMeters,
    };

    const res = await apiClient.post<DeviationCheckResponse>('/routes/deviation-check', payload);
    return res.data;
  },
};
