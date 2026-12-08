import React from 'react';
import { Facility } from '../types/facility';
import { Phone, MapPin, ShieldCheck, CheckCircle2, AlertCircle, Navigation } from 'lucide-react';
import { formatDistance } from '../utils/formatters';

interface FacilityPopupProps {
  facility: Facility;
  onSetDestination: (facility: Facility) => void;
}

export const FacilityPopup: React.FC<FacilityPopupProps> = ({ facility, onSetDestination }) => {
  const isVerified = facility.verification_status === 'Verified';
  const isHospital = facility.facility_type === 'hospital';
  const isFireStation = facility.facility_type === 'fire_station';
  const isVet = facility.facility_type === 'veterinary_hospital';

  return (
    <div className="p-1 max-w-[280px] text-slate-200">
      {/* Header */}
      <div className="flex items-start justify-between gap-1 mb-1.5">
        <h4 className="text-xs font-extrabold text-white leading-tight">{facility.facility_name}</h4>
        <span
          className={`shrink-0 text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded ${
            isHospital
              ? 'bg-red-950/80 text-red-400 border border-red-500/30'
              : isFireStation
              ? 'bg-blue-950/80 text-blue-400 border border-blue-500/30'
              : isVet
              ? 'bg-purple-950/80 text-purple-300 border border-purple-500/30'
              : 'bg-amber-950/80 text-amber-400 border border-amber-500/30'
          }`}
        >
          {facility.facility_type.replace('_', ' ')}
        </span>
      </div>

      {/* Verification status pill */}
      <div className="flex items-center space-x-1 mb-2">
        {isVerified ? (
          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
        ) : (
          <AlertCircle className="w-3 h-3 text-amber-400" />
        )}
        <span
          className={`text-[10px] font-semibold ${
            isVerified ? 'text-emerald-400' : 'text-amber-300'
          }`}
        >
          {facility.verification_status} ({facility.confidence_level} Confidence)
        </span>
      </div>

      {/* Details */}
      <div className="space-y-1 text-[11px] text-slate-300 my-2">
        {facility.address && (
          <div className="flex items-start space-x-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
            <span className="text-slate-300 line-clamp-2">{facility.address}</span>
          </div>
        )}

        {facility.phone_number && (
          <div className="flex items-center space-x-1.5">
            <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <a
              href={`tel:${facility.phone_number}`}
              className="text-emerald-400 hover:underline font-mono font-bold"
            >
              {facility.phone_number}
            </a>
          </div>
        )}

        {facility.distance_km !== undefined && facility.distance_km !== null && (
          <div className="flex items-center space-x-1.5 text-slate-400">
            <Navigation className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <span>{formatDistance(facility.distance_km)} from current position</span>
          </div>
        )}
      </div>

      {/* Source attribution */}
      <div className="text-[9px] text-slate-500 border-t border-charcoal-700 pt-1.5 mt-2 flex justify-between">
        <span>Source: {facility.source}</span>
        {facility.last_verified_date && <span>Checked {facility.last_verified_date}</span>}
      </div>

      {/* Set as destination action */}
      <button
        type="button"
        onClick={() => onSetDestination(facility)}
        className="w-full mt-2.5 py-1.5 px-2 bg-emergency-red hover:bg-emergency-redDark text-white text-[11px] font-bold rounded flex items-center justify-center space-x-1.5 transition-colors shadow"
      >
        <Navigation className="w-3 h-3 fill-white" />
        <span>Navigate to this Facility</span>
      </button>
    </div>
  );
};

