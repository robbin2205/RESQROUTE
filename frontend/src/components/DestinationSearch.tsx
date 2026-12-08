import React, { useState, useEffect, useRef } from 'react';
import { Search, MapPin, X, Loader2, Hospital, Flame, Compass, HeartPulse } from 'lucide-react';
import { geocodingService, GeocodeResult } from '../services/geocoding';
import { VehicleMode, LatLng } from '../types/route';

interface DestinationSearchProps {
  vehicleMode: VehicleMode;
  selectedDestination: LatLng | null;
  onSelectDestination: (dest: LatLng) => void;
  onClearDestination: () => void;
  isMapSelecting: boolean;
  onToggleMapSelecting: () => void;
}

export const DestinationSearch: React.FC<DestinationSearchProps> = ({
  vehicleMode,
  selectedDestination,
  onSelectDestination,
  onClearDestination,
  isMapSelecting,
  onToggleMapSelecting,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Sync external destination label into query if set externally
  useEffect(() => {
    if (selectedDestination?.label) {
      setQuery(selectedDestination.label);
    } else if (!selectedDestination) {
      setQuery('');
    }
  }, [selectedDestination]);

  // Quick preset targets relevant to vehicle mode
  const quickPresets =
    vehicleMode === 'ambulance'
      ? [
          { name: 'NIMHANS Trauma Care', lat: 12.9392, lng: 77.5959, category: 'trauma' },
          { name: 'Victoria Hospital (BMCRI)', lat: 12.9642, lng: 77.5756, category: 'trauma' },
          { name: 'Bowring Hospital', lat: 12.9818, lng: 77.6042, category: 'trauma' },
          { name: 'Manipal Hospital (Old Airport)', lat: 12.9587, lng: 77.6483, category: 'trauma' },
          { name: 'St. John’s Medical College', lat: 12.9304, lng: 77.6208, category: 'trauma' },
          { name: 'Aster CMI Hospital (Hebbal)', lat: 13.0562, lng: 77.5925, category: 'trauma' },
          { name: 'Sakra World (Bellandur)', lat: 12.9277, lng: 77.6844, category: 'specialised' },
          { name: 'Sri Jayadeva Cardiac Inst.', lat: 12.9186, lng: 77.5993, category: 'specialised' },
          { name: 'Kidwai Oncology Inst.', lat: 12.9369, lng: 77.5975, category: 'specialised' },
          { name: 'Narayana Nethralaya (Eye)', lat: 13.0112, lng: 77.5546, category: 'specialised' },
          { name: 'Vani Vilas (Maternal/NICU)', lat: 12.9632, lng: 77.5742, category: 'specialised' },
          { name: 'Indira Gandhi Child Health', lat: 12.9379, lng: 77.5922, category: 'specialised' },
          { name: 'Hebbal Vet College Hospital', lat: 13.0285, lng: 77.5891, category: 'vet' },
          { name: 'Cessna Lifeline Vet (Domlur)', lat: 12.9612, lng: 77.6381, category: 'vet' },
          { name: 'CUPA Animal Trauma (Hebbal)', lat: 13.0279, lng: 77.5878, category: 'vet' },
          { name: 'Bangalore Pet Hospital', lat: 12.9362, lng: 77.6245, category: 'vet' },
        ]
      : [
          { name: 'Commercial St. Textile Market Fire', lat: 12.9815, lng: 77.6080, category: 'fire' },
          { name: 'Peenya Industrial Factory Fire', lat: 13.0320, lng: 77.5140, category: 'fire' },
          { name: 'Whitefield Tech Park Fire Alarm', lat: 12.9860, lng: 77.7310, category: 'fire' },
          { name: 'Koramangala 80ft Rd Complex Fire', lat: 12.9345, lng: 77.6265, category: 'fire' },
          { name: 'Shivajinagar Market Complex Fire', lat: 12.9850, lng: 77.6040, category: 'fire' },
        ];

  // Debounced search
  useEffect(() => {
    if (!query || query.trim().length < 2 || query === selectedDestination?.label) {
      setResults([]);
      setIsLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await geocodingService.search(query);
        setResults(res);
        setIsOpen(true);
      } catch (err) {
        console.warn('Geocoding search failed:', err);
      } finally {
        setIsLoading(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [query, selectedDestination?.label]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectResult = (r: GeocodeResult) => {
    onSelectDestination({
      latitude: r.lat,
      longitude: r.lon,
      label: r.display_name,
    });
    setQuery(r.display_name);
    setIsOpen(false);
  };

  const handleSelectPreset = (p: typeof quickPresets[0]) => {
    onSelectDestination({
      latitude: p.lat,
      longitude: p.lng,
      label: p.name,
    });
    setQuery(p.name);
    setIsOpen(false);
  };

  const handleClear = () => {
    setQuery('');
    setResults([]);
    onClearDestination();
  };

  return (
    <div className="space-y-2 relative" ref={dropdownRef}>
      <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
        <span>{vehicleMode === 'ambulance' ? 'Target Hospital / Emergency Bay' : 'Fire Incident Location'}</span>
        <span className="text-[10px] text-slate-500 lowercase font-normal">Search or click map</span>
      </label>

      {/* Search Input Bar */}
      <div className="relative flex items-center">
        <div className="absolute left-3 text-slate-400 pointer-events-none">
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
          ) : (
            <Search className="w-4 h-4" />
          )}
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (results.length > 0) setIsOpen(true);
          }}
          placeholder={
            vehicleMode === 'ambulance'
              ? 'Search target hospital, clinic, or Bengaluru area...'
              : 'Enter fire incident address, factory, building...'
          }
          className="w-full bg-charcoal-900 border border-charcoal-700 rounded-lg pl-9 pr-16 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
        />

        {query && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-9 text-slate-400 hover:text-white p-1"
            title="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleMapSelecting}
          className={`absolute right-2 p-1.5 rounded transition-colors ${
            isMapSelecting
              ? 'bg-emergency-red text-white animate-pulse'
              : 'text-slate-400 hover:text-white hover:bg-charcoal-800'
          }`}
          title={isMapSelecting ? 'Click anywhere on map to select' : 'Select point on map'}
        >
          <MapPin className="w-4 h-4" />
        </button>
      </div>

      {isMapSelecting && (
        <div className="bg-amber-950/40 border border-amber-600/40 rounded-lg p-2 flex items-center space-x-2 text-[11px] text-amber-300">
          <Compass className="w-4 h-4 text-amber-400 shrink-0 animate-spin" />
          <span>
            {vehicleMode === 'ambulance'
              ? 'Click anywhere on map to set target hospital/destination.'
              : 'Click on map to mark exact Fire Incident location!'}
          </span>
        </div>
      )}

      {/* Inline Autocomplete Results */}
      {isOpen && results.length > 0 && (
        <div className="bg-navy-950 border border-charcoal-700 rounded-lg shadow-2xl max-h-56 overflow-y-auto divide-y divide-charcoal-800">
          {results.map((r) => (
            <button
              key={r.place_id}
              type="button"
              onClick={() => handleSelectResult(r)}
              className="w-full p-2.5 hover:bg-charcoal-800 cursor-pointer transition-colors text-left block"
            >
              <div className="flex items-start space-x-2">
                <MapPin className="w-3.5 h-3.5 text-emergency-red mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">{r.display_name.split(',')[0]}</p>
                  <p className="text-[10px] text-slate-400 line-clamp-2">{r.display_name}</p>
                  <span className="text-[9px] text-blue-400/80 uppercase font-semibold">{r.source}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Quick Target Presets */}
      <div>
        <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1.5">
          {vehicleMode === 'ambulance' ? 'Trauma, Specialised & Vet Hospitals:' : 'Bengaluru Fire Incident Zones:'}
        </p>
        <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
          {quickPresets.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => handleSelectPreset(preset)}
              className={`text-[11px] px-2 py-1 rounded-md border flex items-center space-x-1.5 transition-colors ${
                selectedDestination?.label === preset.name
                  ? 'bg-blue-600/30 border-blue-500 text-white font-bold'
                  : preset.category === 'vet'
                  ? 'bg-purple-950/40 hover:bg-purple-900/50 hover:text-white text-purple-200 border-purple-700/50'
                  : preset.category === 'specialised'
                  ? 'bg-charcoal-800 hover:bg-charcoal-700 hover:text-white text-emerald-200 border-emerald-700/40'
                  : 'bg-charcoal-800 hover:bg-charcoal-700 hover:text-white text-slate-300 border-charcoal-700'
              }`}
            >
              {vehicleMode === 'ambulance' ? (
                preset.category === 'vet' ? (
                  <HeartPulse className="w-3 h-3 text-purple-400 shrink-0" />
                ) : (
                  <Hospital className={`w-3 h-3 shrink-0 ${preset.category === 'specialised' ? 'text-emerald-400' : 'text-red-400'}`} />
                )
              ) : (
                <Flame className="w-3 h-3 text-amber-400 shrink-0" />
              )}
              <span className="truncate max-w-[155px]">{preset.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
