import React, { useState, useEffect, useRef } from 'react';
import { UserCheck, MapPin, X, Loader2, Compass, Search, Navigation } from 'lucide-react';
import { geocodingService, GeocodeResult } from '../services/geocoding';
import { LatLng } from '../types/route';

interface PatientSearchProps {
  patientLocation: LatLng | null;
  onSelectPatient: (patient: LatLng) => void;
  onClearPatient: () => void;
  isMapSelectingPatient: boolean;
  onToggleMapSelectingPatient: () => void;
}

const QUICK_PATIENT_ZONES = [
  { name: 'Koramangala Sony World', lat: 12.9345, lng: 77.6265 },
  { name: 'Indiranagar 100ft Rd', lat: 12.9784, lng: 77.6408 },
  { name: 'MG Road Junction', lat: 12.9754, lng: 77.6068 },
  { name: 'Silk Board Junction', lat: 12.9172, lng: 77.6228 },
  { name: 'Jayanagar 4th Block', lat: 12.9299, lng: 77.5826 },
];

export const PatientSearch: React.FC<PatientSearchProps> = ({
  patientLocation,
  onSelectPatient,
  onClearPatient,
  isMapSelectingPatient,
  onToggleMapSelectingPatient,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (patientLocation?.label) {
      setQuery(patientLocation.label);
      setIsOpen(false);
    } else if (!patientLocation) {
      setQuery('');
    }
  }, [patientLocation]);

  const executeSearch = async (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setHasSearched(false);
      return;
    }
    setIsLoading(true);
    setHasSearched(true);
    try {
      const res = await geocodingService.search(trimmed);
      setResults(res);
      setIsOpen(true);
    } catch (err) {
      console.warn('Patient geocoding search failed:', err);
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!query || query.trim().length < 2 || query === patientLocation?.label) {
      setResults([]);
      setIsLoading(false);
      setHasSearched(false);
      return;
    }

    const timer = setTimeout(() => {
      executeSearch(query);
    }, 350);

    return () => clearTimeout(timer);
  }, [query, patientLocation?.label]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectResult = (r: GeocodeResult) => {
    onSelectPatient({
      latitude: r.lat,
      longitude: r.lon,
      label: r.display_name,
    });
    setQuery(r.display_name);
    setResults([]);
    setHasSearched(false);
    setIsOpen(false);
  };

  const handleClear = () => {
    setQuery('');
    setResults([]);
    setHasSearched(false);
    setIsOpen(false);
    setGpsError(null);
    onClearPatient();
  };

  const handleKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (results.length > 0 && isOpen) {
        handleSelectResult(results[0]);
      } else {
        await executeSearch(query);
      }
    }
  };

  const handleUseBrowserLocation = () => {
    setGpsError(null);
    if (!('geolocation' in navigator)) {
      setGpsError('Geolocation is not supported by this browser.');
      return;
    }
    setIsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLoading(false);
        onSelectPatient({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          label: `Patient GPS (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`,
        });
      },
      (err) => {
        setIsLoading(false);
        setGpsError(`GPS denied/unavailable (${err.message}). Type address or click Map Pin.`);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div
      className="bg-sky-950/25 border border-sky-500/35 rounded-xl p-3 space-y-2 relative"
      ref={containerRef}
    >
      <label className="text-[11px] font-bold text-sky-300 uppercase tracking-wider flex items-center justify-between">
        <span className="flex items-center space-x-1.5">
          <UserCheck className="w-3.5 h-3.5 text-sky-400" />
          <span>Patient Pickup Location</span>
        </span>
        <button
          type="button"
          onClick={handleUseBrowserLocation}
          className="text-[10px] text-sky-300 hover:text-white underline flex items-center space-x-1 normal-case font-semibold"
          title="Use current device GPS as patient pickup location"
        >
          <Navigation className="w-2.5 h-2.5" />
          <span>Use My GPS</span>
        </button>
      </label>

      <div className="relative flex items-center">
        <div className="absolute left-3 text-sky-400 pointer-events-none">
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
          ) : (
            <Search className="w-4 h-4" />
          )}
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (results.length > 0) setIsOpen(true);
          }}
          placeholder="Type home address, street, area, PIN or lat,lng..."
          className="w-full bg-charcoal-900 border border-charcoal-700 rounded-lg pl-9 pr-16 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all"
        />

        {query && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-9 text-slate-400 hover:text-white p-1"
            title="Clear patient pickup location"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleMapSelectingPatient}
          className={`absolute right-2 p-1.5 rounded transition-colors ${
            isMapSelectingPatient
              ? 'bg-sky-500 text-slate-950 animate-pulse'
              : 'text-slate-400 hover:text-white hover:bg-charcoal-800'
          }`}
          title={isMapSelectingPatient ? 'Click anywhere on map to place patient pin' : 'Pick patient location on map'}
        >
          <MapPin className="w-4 h-4" />
        </button>
      </div>

      {gpsError && (
        <p className="text-[10px] text-amber-300 bg-amber-950/40 border border-amber-600/40 rounded px-2 py-1">
          {gpsError}
        </p>
      )}

      {isMapSelectingPatient && (
        <div className="bg-sky-950/60 border border-sky-500/50 rounded-lg p-2 flex items-center space-x-2 text-[11px] text-sky-200">
          <Compass className="w-4 h-4 text-sky-400 shrink-0 animate-spin" />
          <span>Click anywhere on the map to set the Patient&apos;s location.</span>
        </div>
      )}

      {/* Inline Autocomplete Results (Never clipped by parent overflow) */}
      {isOpen && results.length > 0 && (
        <div className="bg-navy-950 border border-sky-500/50 rounded-lg shadow-2xl max-h-52 overflow-y-auto divide-y divide-charcoal-800">
          {results.map((r) => (
            <button
              key={r.place_id}
              type="button"
              onClick={() => handleSelectResult(r)}
              className="w-full p-2.5 hover:bg-charcoal-800 cursor-pointer transition-colors text-left block"
            >
              <div className="flex items-start space-x-2">
                <MapPin className="w-3.5 h-3.5 text-sky-400 mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">{r.display_name.split(',')[0]}</p>
                  <p className="text-[10px] text-slate-300 line-clamp-2">{r.display_name}</p>
                  <span className="text-[9px] text-sky-400/80 uppercase font-semibold">{r.source}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {isOpen && hasSearched && !isLoading && results.length === 0 && (
        <div className="bg-navy-950 border border-charcoal-700 rounded-lg p-2.5 text-[11px] text-slate-400">
          No exact match for &quot;{query}&quot;. Try adding your area/PIN code (e.g. &quot;HSR Layout 560102&quot;) or click the <strong className="text-sky-300">Map Pin</strong> icon to drop a pin on your home.
        </div>
      )}

      {!patientLocation && !isOpen && (
        <div className="flex flex-wrap gap-1">
          {QUICK_PATIENT_ZONES.map((z) => (
            <button
              key={z.name}
              type="button"
              onClick={() => {
                onSelectPatient({ latitude: z.lat, longitude: z.lng, label: z.name });
                setQuery(z.name);
                setIsOpen(false);
              }}
              className="text-[10px] px-2 py-0.5 rounded bg-charcoal-800 hover:bg-sky-900/50 text-sky-200 border border-charcoal-700 hover:border-sky-500/50 transition-colors"
            >
              + {z.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
