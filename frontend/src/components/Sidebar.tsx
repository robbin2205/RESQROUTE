import React, { useState } from 'react';
import {
  Compass,
  ChevronDown,
  ChevronUp,
  Hospital,
  Flame,
  ArrowRight,
  CheckCircle,
  PlusCircle,
  Ban,
} from 'lucide-react';
import { VehicleMode, RouteAlternative, LatLng, HospitalRerouteScenario } from '../types/route';
import { Facility } from '../types/facility';
import { DEMO_PRESET_LOCATIONS, FIRE_STATION_DEPOTS } from '../utils/coordinates';
import { GpsStatus } from '../hooks/useGeolocation';
import { VehicleModeSelector } from './VehicleModeSelector';
import { DestinationSearch } from './DestinationSearch';
import { PatientSearch } from './PatientSearch';
import { RouteCard } from './RouteCard';
import { RouteComparison } from './RouteComparison';
import { formatDistance, formatDuration } from '../utils/formatters';

export type DispatchLeg = 'to_patient' | 'to_hospital';

interface SidebarProps {
  vehicleMode: VehicleMode;
  onModeChange: (mode: VehicleMode) => void;
  gpsStatus: GpsStatus;
  driverCoords: { latitude: number; longitude: number; label?: string };
  isDemoMode: boolean;
  onRequestDeviceLocation: () => void;
  onSelectDemoLocation: (loc: (typeof DEMO_PRESET_LOCATIONS)[0]) => void;
  patientLocation: LatLng | null;
  onSelectPatient: (patient: LatLng) => void;
  onClearPatient: () => void;
  isMapSelectingPatient: boolean;
  onToggleMapSelectingPatient: () => void;
  activeLeg: DispatchLeg;
  onSelectLeg: (leg: DispatchLeg) => void;
  onConfirmPatientPickup: () => void;
  leg1BestRoute: RouteAlternative | null;
  leg2BestRoute: RouteAlternative | null;
  destination: LatLng | null;
  onSelectDestination: (dest: LatLng) => void;
  onClearDestination: () => void;
  isMapSelecting: boolean;
  onToggleMapSelecting: () => void;
  routes: RouteAlternative[];
  selectedRouteIndex: number;
  onSelectRouteIndex: (idx: number) => void;
  isLoadingRoutes: boolean;
  onStartNavigation: () => void;
  nearbyFacilities: Facility[];
  onSelectFacility: (facility: Facility) => void;
  isNavigating: boolean;
  onOpenStatusModal: () => void;
  onOpenAddHospital: () => void;
  simulateShortRoadBlocks: boolean;
  onToggleShortRoadBlocks: () => void;
  rerouteScenario: HospitalRerouteScenario | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  vehicleMode,
  onModeChange,
  gpsStatus: _gpsStatus,
  driverCoords,
  isDemoMode,
  onRequestDeviceLocation,
  onSelectDemoLocation,
  patientLocation,
  onSelectPatient,
  onClearPatient,
  isMapSelectingPatient,
  onToggleMapSelectingPatient,
  activeLeg,
  onSelectLeg,
  onConfirmPatientPickup,
  leg1BestRoute,
  leg2BestRoute,
  destination,
  onSelectDestination,
  onClearDestination,
  isMapSelecting,
  onToggleMapSelecting,
  routes,
  selectedRouteIndex,
  onSelectRouteIndex,
  isLoadingRoutes,
  onStartNavigation,
  nearbyFacilities,
  onSelectFacility,
  isNavigating,
  onOpenStatusModal,
  onOpenAddHospital,
  simulateShortRoadBlocks,
  onToggleShortRoadBlocks,
  rerouteScenario,
}) => {
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [facilityFilter, setFacilityFilter] = useState<'all' | 'hospital' | 'veterinary_hospital' | 'fire_station'>('all');

  const isFireMode = vehicleMode === 'fire_service';
  const originHubs = isFireMode ? FIRE_STATION_DEPOTS : DEMO_PRESET_LOCATIONS;

  const filteredNearby = nearbyFacilities.filter((f) => {
    if (facilityFilter === 'all') return true;
    return f.facility_type === facilityFilter;
  });

  const totalMissionMinutes =
    (leg1BestRoute?.duration_minutes || 0) + (leg2BestRoute?.duration_minutes || 0);
  const totalMissionKm =
    (leg1BestRoute?.distance_km || 0) + (leg2BestRoute?.distance_km || 0);

  return (
    <aside className="w-full md:w-96 lg:w-[420px] bg-navy-900 border-r border-charcoal-800 flex flex-col h-full z-20 shrink-0 overflow-hidden text-left">
      <div className="p-4 space-y-4 overflow-y-auto flex-1">
        {/* 1. Emergency Vehicle Mode Selector */}
        <div>
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
            Active Emergency Mode
          </label>
          <VehicleModeSelector
            currentMode={vehicleMode}
            onModeChange={onModeChange}
            disabled={isNavigating}
          />
        </div>

        {/* 2. Dispatch Origin (Point A) */}
        <div className="bg-charcoal-900 border border-charcoal-800 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
              <Compass className={`w-3.5 h-3.5 ${isFireMode ? 'text-blue-400' : 'text-red-400'}`} />
              <span>
                {isFireMode ? 'Point A: Dispatched Fire Station (Depot)' : 'Point A: Driver Current Location'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setShowLocationPicker(!showLocationPicker)}
              className="text-[11px] text-blue-400 hover:text-blue-300 font-semibold flex items-center space-x-0.5"
            >
              <span>{isFireMode ? 'Change Station' : 'Change Location'}</span>
              {showLocationPicker ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>

          <div className="flex items-start space-x-2">
            <div className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 animate-pulse ${isFireMode ? 'bg-blue-400' : 'bg-emerald-400'}`} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white truncate">
                {driverCoords.label || (isFireMode ? 'High Grounds Fire Station' : 'Active Position')}
              </p>
              <p className="text-[10px] text-slate-400 font-mono">
                {driverCoords.latitude.toFixed(4)}° N, {driverCoords.longitude.toFixed(4)}° E
              </p>
            </div>
          </div>

          {showLocationPicker && (
            <div className="pt-2 border-t border-charcoal-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-slate-400">
                  {isFireMode ? 'Select Dispatch Fire Station:' : 'Predefined Bengaluru Hubs:'}
                </span>
                {!isFireMode && (
                  <button
                    type="button"
                    onClick={onRequestDeviceLocation}
                    className="text-[10px] text-emerald-400 hover:text-emerald-300 font-bold underline"
                  >
                    Use Live GPS
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-1 max-h-44 overflow-y-auto">
                {originHubs.map((loc) => (
                  <button
                    key={loc.name}
                    type="button"
                    onClick={() => {
                      onSelectDemoLocation(loc);
                      setShowLocationPicker(false);
                    }}
                    className={`text-left px-2.5 py-1.5 rounded text-xs transition-colors truncate ${
                      driverCoords.label?.includes(loc.name)
                        ? 'bg-blue-600/30 border border-blue-500/50 text-white font-bold'
                        : 'bg-charcoal-800 hover:bg-charcoal-700 text-slate-300'
                    }`}
                  >
                    {isFireMode ? `🚒 ${loc.name}` : `📍 ${loc.name}`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 2B. Patient Pickup Location (Ambulance Mode Only) */}
        {!isFireMode && (
          <PatientSearch
            patientLocation={patientLocation}
            onSelectPatient={onSelectPatient}
            onClearPatient={onClearPatient}
            isMapSelectingPatient={isMapSelectingPatient}
            onToggleMapSelectingPatient={onToggleMapSelectingPatient}
          />
        )}

        {/* 3. Emergency Destination (Point B) + Add Hospital Button */}
        <div className="space-y-2">
          {!isFireMode && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onOpenAddHospital}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-500/40 font-bold flex items-center space-x-1 transition-colors"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Add Custom Hospital</span>
              </button>
            </div>
          )}

          <DestinationSearch
            vehicleMode={vehicleMode}
            selectedDestination={destination}
            onSelectDestination={onSelectDestination}
            onClearDestination={onClearDestination}
            isMapSelecting={isMapSelecting}
            onToggleMapSelecting={onToggleMapSelecting}
          />
        </div>

        {/* 3A. Demo Switch: Block Short Roads to Hospital A -> Reroute to 2nd Closest Hospital */}
        {!isFireMode && destination && (
          <div className="bg-amber-950/25 border border-amber-500/40 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-amber-300 uppercase tracking-wider flex items-center space-x-1.5">
                  <Ban className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>Short-Road Blockage Switch</span>
                </p>
                <p className="text-[10px] text-slate-400 leading-tight mt-0.5">
                  Blocks short roads to Hospital A (leaves only longest detour) &amp; reroutes to 2nd closest hospital.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={simulateShortRoadBlocks}
                onClick={onToggleShortRoadBlocks}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  simulateShortRoadBlocks ? 'bg-rose-600' : 'bg-charcoal-700'
                }`}
                title="Flick switch to block short roads to target hospital"
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    simulateShortRoadBlocks ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {simulateShortRoadBlocks && rerouteScenario && (
              <div className="bg-navy-950/90 border border-rose-500/40 rounded-lg p-2.5 space-y-1.5 text-[11px]">
                <p className="font-bold text-rose-300">
                  ⛔ {rerouteScenario.blocked_short_routes.length} Short Road(s) to {rerouteScenario.original_hospital_name} Blocked
                </p>
                {rerouteScenario.longest_open_route && (
                  <p className="text-amber-300 text-[10px]">
                    • Longest open detour: {rerouteScenario.longest_open_route.distance_km} km ({formatDuration(rerouteScenario.longest_open_route.duration_minutes)})
                  </p>
                )}
                <p className="text-emerald-300 font-bold">
                  ✓ Rerouted to 2nd Closest: {rerouteScenario.rerouted_hospital.facility_name}
                </p>
                {rerouteScenario.time_saved_minutes > 0 && (
                  <p className="text-[10px] text-emerald-400">
                    Saves ~{rerouteScenario.time_saved_minutes} min ({rerouteScenario.distance_saved_km} km) vs longest detour
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3B. Two-Leg Ambulance Dispatch Switcher (when Patient Pickup is set) */}
        {!isFireMode && patientLocation && (
          <div className="bg-navy-950 border border-sky-500/40 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between text-[10px] uppercase font-bold tracking-wider">
              <span className="text-sky-300">2-Leg Ambulance Dispatch</span>
              {leg1BestRoute && leg2BestRoute && (
                <span className="text-emerald-400">
                  Total: {formatDuration(totalMissionMinutes)} · {formatDistance(totalMissionKm)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onSelectLeg('to_patient')}
                className={`p-2 rounded-lg border text-left transition-all ${
                  activeLeg === 'to_patient'
                    ? 'bg-sky-500/20 border-sky-400 text-white ring-1 ring-sky-400/50'
                    : 'bg-charcoal-900 border-charcoal-800 text-slate-400 hover:text-white'
                }`}
              >
                <span className="text-[10px] font-bold uppercase block text-sky-300">
                  Leg 1: To Patient
                </span>
                <span className="text-xs font-extrabold block mt-0.5">
                  {leg1BestRoute
                    ? `${formatDuration(leg1BestRoute.duration_minutes)} · ${formatDistance(leg1BestRoute.distance_km)}`
                    : 'Calculating...'}
                </span>
              </button>

              <button
                type="button"
                disabled={!destination}
                onClick={() => onSelectLeg('to_hospital')}
                className={`p-2 rounded-lg border text-left transition-all ${
                  !destination
                    ? 'bg-charcoal-900/40 border-charcoal-800 text-slate-600 cursor-not-allowed'
                    : activeLeg === 'to_hospital'
                    ? 'bg-emerald-500/20 border-emerald-400 text-white ring-1 ring-emerald-400/50'
                    : 'bg-charcoal-900 border-charcoal-800 text-slate-400 hover:text-white'
                }`}
              >
                <span className="text-[10px] font-bold uppercase block text-emerald-300">
                  Leg 2: To Hospital
                </span>
                <span className="text-xs font-extrabold block mt-0.5">
                  {!destination
                    ? 'Select hospital'
                    : leg2BestRoute
                    ? `${formatDuration(leg2BestRoute.duration_minutes)} · ${formatDistance(leg2BestRoute.distance_km)}`
                    : 'Calculating...'}
                </span>
              </button>
            </div>

            {activeLeg === 'to_patient' && destination && (
              <button
                type="button"
                onClick={onConfirmPatientPickup}
                className="w-full py-1.5 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] flex items-center justify-center space-x-1.5 transition-colors shadow"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Patient Picked Up</span>
                <ArrowRight className="w-3.5 h-3.5" />
                <span>Route to Hospital</span>
              </button>
            )}
          </div>
        )}

        {/* 4. Calculated Routes & Alternatives Section */}
        {isLoadingRoutes && (
          <div className="bg-charcoal-900 border border-charcoal-800 rounded-xl p-4 text-center space-y-2 animate-pulse">
            <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-bold text-white">Calculating traffic-optimized route...</p>
            <p className="text-[10px] text-slate-400">
              {isFireMode
                ? 'Routing from Fire Station to Incident along wide arterial corridors'
                : patientLocation && activeLeg === 'to_patient'
                ? 'Routing from Driver Location to Patient Pickup'
                : 'Routing to Trauma Center factoring in live TomTom congestion'}
            </p>
          </div>
        )}

        {!isLoadingRoutes && routes.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {!isFireMode && patientLocation
                  ? activeLeg === 'to_patient'
                    ? `Leg 1: Driver → Patient (${routes.length})`
                    : `Leg 2: Patient → Hospital (${routes.length})`
                  : `Optimized Routes (${routes.length})`}
              </span>
              <span className="text-[10px] text-emerald-400 font-semibold">
                {routes[0].duration_type === 'traffic_adjusted'
                  ? '• Live Traffic-Aware'
                  : '• Baseline Speed Model'}
              </span>
            </div>

            {routes.map((route, idx) => (
              <RouteCard
                key={`route-${idx}`}
                route={route}
                isSelected={selectedRouteIndex === idx}
                onSelect={() => onSelectRouteIndex(idx)}
                onStartNavigation={onStartNavigation}
              />
            ))}

            <RouteComparison
              routes={routes}
              selectedIndex={selectedRouteIndex}
              onSelectRoute={onSelectRouteIndex}
            />
          </div>
        )}

        {/* 5. Emergency Facilities Directory */}
        <div className="space-y-2 pt-2 border-t border-charcoal-800">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              {isFireMode ? 'Bengaluru Fire Stations' : 'Nearby Trauma Facilities'}
            </span>
            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={() => setFacilityFilter('all')}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  facilityFilter === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setFacilityFilter('hospital')}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  facilityFilter === 'hospital'
                    ? 'bg-emergency-red text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Hospitals
              </button>
              <button
                type="button"
                onClick={() => setFacilityFilter('veterinary_hospital')}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  facilityFilter === 'veterinary_hospital'
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Vet
              </button>
              <button
                type="button"
                onClick={() => setFacilityFilter('fire_station')}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  facilityFilter === 'fire_station'
                    ? 'bg-emergency-blue text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Fire
              </button>
            </div>
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {filteredNearby.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">
                No facilities found in current radius.
              </p>
            ) : (
              filteredNearby.slice(0, 25).map((f) => (
                <div
                  key={f.id}
                  onClick={() => onSelectFacility(f)}
                  className="bg-charcoal-900 hover:bg-charcoal-800 border border-charcoal-800 hover:border-charcoal-700 rounded-lg p-2 transition-all cursor-pointer flex items-center justify-between"
                >
                  <div className="flex items-center space-x-2 min-w-0 flex-1">
                    <div
                      className={`w-6 h-6 rounded flex items-center justify-center text-white shrink-0 ${
                        f.facility_type === 'hospital'
                          ? 'bg-emergency-red'
                          : f.facility_type === 'fire_station'
                          ? 'bg-emergency-blue'
                          : f.facility_type === 'veterinary_hospital'
                          ? 'bg-purple-600'
                          : 'bg-amber-600'
                      }`}
                    >
                      {f.facility_type === 'hospital' || f.facility_type === 'veterinary_hospital' ? (
                        <Hospital className="w-3.5 h-3.5" />
                      ) : (
                        <Flame className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white truncate">{f.facility_name}</p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {f.verification_status} • {f.source}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 pl-2">
                    <span className="text-xs font-bold text-blue-400 block">
                      {f.distance_km !== undefined && f.distance_km !== null
                        ? formatDistance(f.distance_km)
                        : ''}
                    </span>
                    <span className="text-[9px] text-slate-500 uppercase">
                      {isFireMode ? 'View Station' : 'Dispatch'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Sidebar Footer */}
      <div className="p-3 bg-navy-950 border-t border-charcoal-800 text-[10px] text-slate-500 flex items-center justify-between shrink-0">
        <span className="truncate">ResQRoute v1.0 • Emergency Routing</span>
        <button
          onClick={onOpenStatusModal}
          className="text-blue-400 hover:underline shrink-0 ml-2"
        >
          View Telemetry
        </button>
      </div>
    </aside>
  );
};
