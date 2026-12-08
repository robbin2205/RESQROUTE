import { apiClient } from './api';
import { TrafficStatusResponse } from '../types/navigation';

export interface TrafficHotspot {
  id: string;
  name: string;
  lat: number;
  lon: number;
  corridor: string;
  status: string;
  traffic_level: 'normal' | 'moderate' | 'heavy';
  color: string;
  current_speed_kmh: number;
  free_flow_speed_kmh: number;
  congestion_ratio: number;
  delay_minutes: number;
}

export interface TrafficIncident {
  lat: number;
  lon: number;
  description: string;
  magnitude: number;
  category: number;
  is_closure: boolean;
}

export const trafficService = {
  async getStatus(): Promise<TrafficStatusResponse> {
    const res = await apiClient.get<TrafficStatusResponse>('/traffic/status');
    return res.data;
  },

  async getFlow(lat: number, lon: number) {
    const res = await apiClient.get('/traffic/flow', { params: { lat, lon } });
    return res.data;
  },

  async getIncidents(minLat?: number, minLon?: number, maxLat?: number, maxLon?: number): Promise<TrafficIncident[]> {
    const res = await apiClient.get<{ incidents: TrafficIncident[] }>('/traffic/incidents', {
      params: { min_lat: minLat, min_lon: minLon, max_lat: maxLat, max_lon: maxLon },
    });
    return res.data.incidents || [];
  },

  async getTrafficHotspots(): Promise<TrafficHotspot[]> {
    const res = await apiClient.get<{ hotspots: TrafficHotspot[]; source: string }>('/traffic/hotspots');
    return res.data.hotspots || [];
  },
};
