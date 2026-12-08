export type FacilityType = 'hospital' | 'fire_station' | 'ambulance_station' | 'veterinary_hospital';

export type VerificationStatus = 'Verified' | 'Partially Verified' | 'Unverified';

export type ConfidenceLevel = 'High' | 'Medium' | 'Low';

export interface Facility {
  id: number;
  facility_name: string;
  facility_type: FacilityType;
  latitude: number;
  longitude: number;
  address?: string | null;
  phone_number?: string | null;
  source: string;
  source_url?: string | null;
  verification_status: VerificationStatus;
  last_verified_date?: string | null;
  confidence_level: ConfidenceLevel;
  additional_notes?: string | null;
  distance_km?: number | null;
}

export interface FacilityListResponse {
  total: number;
  facilities: Facility[];
  source_summary: Record<string, number>;
}

