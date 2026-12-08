import React, { useState } from 'react';
import { X, Hospital, MapPin, Search, Loader2, CheckCircle2 } from 'lucide-react';
import { geocodingService, GeocodeResult } from '../services/geocoding';
import { facilitiesService } from '../services/facilities';
import { Facility } from '../types/facility';

interface AddHospitalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onHospitalAdded: (facility: Facility) => void;
}

export const AddHospitalModal: React.FC<AddHospitalModalProps> = ({
  isOpen,
  onClose,
  onHospitalAdded,
}) => {
  const [name, setName] = useState('');
  const [facilityType, setFacilityType] = useState<'hospital' | 'veterinary_hospital'>('hospital');
  const [addressQuery, setAddressQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedLat, setSelectedLat] = useState<string>('12.9680');
  const [selectedLng, setSelectedLng] = useState<string>('77.5900');
  const [phone, setPhone] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSearchAddress = async () => {
    if (addressQuery.trim().length < 2) return;
    setIsSearching(true);
    setError(null);
    try {
      const res = await geocodingService.search(addressQuery.trim());
      setSearchResults(res);
      if (res.length > 0) {
        setSelectedLat(res[0].lat.toFixed(6));
        setSelectedLng(res[0].lon.toFixed(6));
      }
    } catch {
      setError('Address lookup failed. You can enter coordinates directly.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    const lat = parseFloat(selectedLat);
    const lng = parseFloat(selectedLng);

    if (!trimmedName) {
      setError('Please enter a hospital name.');
      return;
    }
    if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setError('Please provide valid latitude and longitude.');
      return;
    }

    setIsSaving(true);
    try {
      const created = await facilitiesService.createFacility({
        facility_name: trimmedName,
        facility_type: facilityType,
        latitude: lat,
        longitude: lng,
        address: addressQuery.trim() || `Bengaluru (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        phone_number: phone.trim() || undefined,
        additional_notes: 'Added via ResQRoute Hospital Directory Manager.',
      });
      setName('');
      setAddressQuery('');
      setSearchResults([]);
      setPhone('');
      onHospitalAdded(created);
      onClose();
    } catch {
      setError('Failed to save hospital. Check backend connection.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-navy-900 border border-charcoal-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden text-left">
        <div className="px-5 py-3.5 border-b border-charcoal-800 flex items-center justify-between bg-navy-950">
          <div className="flex items-center space-x-2">
            <Hospital className="w-5 h-5 text-emergency-red" />
            <h3 className="font-extrabold text-white text-sm">Add Hospital to ResQRoute</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-charcoal-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          {error && (
            <div className="p-2 rounded bg-rose-950/60 border border-rose-500/50 text-rose-200 text-[11px]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
              Hospital Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., St. Martha's Hospital or Demo Hospital A"
              className="w-full bg-charcoal-900 border border-charcoal-700 rounded-lg px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
              Category
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFacilityType('hospital')}
                className={`py-1.5 rounded-lg border font-bold ${
                  facilityType === 'hospital'
                    ? 'bg-emergency-red/20 border-emergency-red text-white'
                    : 'bg-charcoal-900 border-charcoal-700 text-slate-400'
                }`}
              >
                Human / Specialised
              </button>
              <button
                type="button"
                onClick={() => setFacilityType('veterinary_hospital')}
                className={`py-1.5 rounded-lg border font-bold ${
                  facilityType === 'veterinary_hospital'
                    ? 'bg-purple-600/25 border-purple-500 text-white'
                    : 'bg-charcoal-900 border-charcoal-700 text-slate-400'
                }`}
              >
                Veterinary Hospital
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
              Find Address (TomTom Geocoder)
            </label>
            <div className="flex space-x-1.5">
              <input
                type="text"
                value={addressQuery}
                onChange={(e) => setAddressQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSearchAddress();
                  }
                }}
                placeholder="Search Bengaluru street, area, or PIN..."
                className="flex-1 bg-charcoal-900 border border-charcoal-700 rounded-lg px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleSearchAddress}
                disabled={isSearching}
                className="px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold flex items-center space-x-1"
              >
                {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                <span>Find</span>
              </button>
            </div>

            {searchResults.length > 0 && (
              <div className="mt-1.5 bg-navy-950 border border-charcoal-700 rounded-lg max-h-32 overflow-y-auto divide-y divide-charcoal-800">
                {searchResults.map((r) => (
                  <button
                    key={r.place_id}
                    type="button"
                    onClick={() => {
                      setAddressQuery(r.display_name);
                      setSelectedLat(r.lat.toFixed(6));
                      setSelectedLng(r.lon.toFixed(6));
                      setSearchResults([]);
                    }}
                    className="w-full text-left p-2 hover:bg-charcoal-800 text-[11px] flex items-start space-x-1.5"
                  >
                    <MapPin className="w-3 h-3 text-red-400 shrink-0 mt-0.5" />
                    <span className="text-slate-200 line-clamp-2">{r.display_name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                Latitude *
              </label>
              <input
                type="text"
                value={selectedLat}
                onChange={(e) => setSelectedLat(e.target.value)}
                className="w-full bg-charcoal-900 border border-charcoal-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                Longitude *
              </label>
              <input
                type="text"
                value={selectedLng}
                onChange={(e) => setSelectedLng(e.target.value)}
                className="w-full bg-charcoal-900 border border-charcoal-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
              Emergency Contact (Optional)
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 80 ..."
              className="w-full bg-charcoal-900 border border-charcoal-700 rounded-lg px-3 py-1.5 text-white placeholder-slate-500"
            />
          </div>

          <div className="pt-2 flex justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-slate-300 font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold flex items-center space-x-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSaving ? 'Saving...' : 'Add & Target Hospital'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
