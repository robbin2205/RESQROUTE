import { apiClient } from './api';
import { Facility, FacilityListResponse } from '../types/facility';

export const facilitiesService = {
  async getFacilities(type?: string, verification_status?: string, limit: number = 100): Promise<FacilityListResponse> {
    const params: Record<string, string | number> = { limit };
    if (type && type !== 'all') params.type = type;
    if (verification_status) params.verification_status = verification_status;

    const res = await apiClient.get<FacilityListResponse>('/facilities', { params });
    return res.data;
  },

  async getNearbyFacilities(
    lat: number,
    lon: number,
    type?: string,
    radius: number = 30,
    limit: number = 15
  ): Promise<Facility[]> {
    const params: Record<string, string | number> = { lat, lon, radius, limit };
    if (type && type !== 'all') params.type = type;

    const res = await apiClient.get<Facility[]>('/facilities/nearby', { params });
    return res.data;
  },

  async getFacilityById(id: number): Promise<Facility> {
    const res = await apiClient.get<Facility>(`/facilities/${id}`);
    return res.data;
  },

  async syncFromOverpass(): Promise<{ status: string; message: string; added_count: number }> {
    const res = await apiClient.post('/facilities/sync-overpass');
    return res.data;
  },

  async createFacility(payload: {
    facility_name: string;
    facility_type: 'hospital' | 'veterinary_hospital' | 'fire_station' | 'ambulance_station';
    latitude: number;
    longitude: number;
    address?: string;
    phone_number?: string;
    additional_notes?: string;
  }): Promise<Facility> {
    const res = await apiClient.post<Facility>('/facilities', {
      ...payload,
      source: 'User Added (Demo Directory)',
      verification_status: 'Partially Verified',
      confidence_level: 'Medium',
    });
    return res.data;
  },
};

