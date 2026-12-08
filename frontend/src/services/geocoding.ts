import { apiClient } from './api';

export interface GeocodeResult {
  place_id: string;
  display_name: string;
  lat: number;
  lon: number;
  type: string;
  source: string;
}

export const geocodingService = {
  async search(query: string): Promise<GeocodeResult[]> {
    if (!query || query.trim().length < 2) return [];
    const res = await apiClient.get<{ results: GeocodeResult[] }>('/geocode', {
      params: { q: query.trim() },
    });
    return res.data.results || [];
  },
};

