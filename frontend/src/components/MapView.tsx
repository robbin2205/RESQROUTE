import React, { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import { Facility } from '../types/facility';
import { RouteAlternative, VehicleMode, LatLng, TriageDiversion, HospitalRerouteScenario } from '../types/route';
import {
  BENGALURU_CENTER,
  createDriverIcon,
  createDestinationIcon,
  createPatientIcon,
  createFacilityIcon,
  createHotspotIcon,
  createIncidentIcon,
  createDemoBlockIcon,
} from '../utils/coordinates';
import { FacilityPopup } from './FacilityPopup';
import { trafficService, TrafficHotspot, TrafficIncident } from '../services/traffic';
import { Crosshair, Activity, AlertTriangle, Navigation } from 'lucide-react';

interface MapViewProps {
  driverLocation: { latitude: number; longitude: number; label?: string };
  patientLocation: LatLng | null;
  destination: LatLng | null;
  vehicleMode: VehicleMode;
  facilities: Facility[];
  routes: RouteAlternative[];
  secondaryLegRoute: RouteAlternative | null;
  selectedRouteIndex: number;
  onSelectFacilityAsDestination: (facility: Facility) => void;
  onMapClickSetDestination: (coords: { lat: number; lng: number }) => void;
  onMapClickSetPatient: (coords: { lat: number; lng: number }) => void;
  isMapSelecting: boolean;
  isMapSelectingPatient: boolean;
  hasDeviated: boolean;
  isTrafficActive: boolean;
  onToggleTraffic: () => void;
  allRoutesBlocked: boolean;
  triageDiversion: TriageDiversion | null;
  onAcceptTriageDiversion: (diversion: TriageDiversion) => void;
  rerouteScenario?: HospitalRerouteScenario | null;
  isDarkMode: boolean;
}

function MapController({
  driverLocation,
  patientLocation,
  destination,
  routes,
  secondaryLegRoute,
  selectedRouteIndex,
  onRecenterTrigger,
}: {
  driverLocation: { latitude: number; longitude: number };
  patientLocation: LatLng | null;
  destination: LatLng | null;
  routes: RouteAlternative[];
  secondaryLegRoute: RouteAlternative | null;
  selectedRouteIndex: number;
  onRecenterTrigger: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (onRecenterTrigger > 0) {
      map.flyTo([driverLocation.latitude, driverLocation.longitude], 14, {
        duration: 1.2,
      });
    }
  }, [onRecenterTrigger, driverLocation, map]);

  useEffect(() => {
    const allCoords: [number, number][] = [];
    if (routes.length > 0 && routes[selectedRouteIndex]) {
      routes[selectedRouteIndex].geometry.coordinates.forEach((c) => allCoords.push([c[1], c[0]]));
    }
    if (secondaryLegRoute) {
      secondaryLegRoute.geometry.coordinates.forEach((c) => allCoords.push([c[1], c[0]]));
    }

    if (allCoords.length > 1) {
      const bounds = L.latLngBounds(allCoords);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
    } else if (patientLocation || destination) {
      const pts: [number, number][] = [[driverLocation.latitude, driverLocation.longitude]];
      if (patientLocation) pts.push([patientLocation.latitude, patientLocation.longitude]);
      if (destination) pts.push([destination.latitude, destination.longitude]);
      map.fitBounds(L.latLngBounds(pts), { padding: [60, 60], maxZoom: 15 });
    }
  }, [routes, secondaryLegRoute, selectedRouteIndex, patientLocation, destination, driverLocation, map]);

  return null;
}

function MapClickHandler({
  isMapSelecting,
  isMapSelectingPatient,
  onMapClickDestination,
  onMapClickPatient,
}: {
  isMapSelecting: boolean;
  isMapSelectingPatient: boolean;
  onMapClickDestination: (coords: { lat: number; lng: number }) => void;
  onMapClickPatient: (coords: { lat: number; lng: number }) => void;
}) {
  useMapEvents({
    click(e) {
      if (isMapSelectingPatient) {
        onMapClickPatient({ lat: e.latlng.lat, lng: e.latlng.lng });
      } else if (isMapSelecting) {
        onMapClickDestination({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    },
  });
  return null;
}

export const MapView: React.FC<MapViewProps> = ({
  driverLocation,
  patientLocation,
  destination,
  vehicleMode,
  facilities,
  routes,
  secondaryLegRoute,
  selectedRouteIndex,
  onSelectFacilityAsDestination,
  onMapClickSetDestination,
  onMapClickSetPatient,
  isMapSelecting,
  isMapSelectingPatient,
  hasDeviated,
  isTrafficActive,
  onToggleTraffic,
  allRoutesBlocked,
  triageDiversion,
  onAcceptTriageDiversion,
  rerouteScenario = null,
  isDarkMode,
}) => {
  const [recenterCount, setRecenterCount] = useState(0);
  const [hotspots, setHotspots] = useState<TrafficHotspot[]>([]);
  const [incidents, setIncidents] = useState<TrafficIncident[]>([]);

  useEffect(() => {
    if (isTrafficActive) {
      trafficService.getTrafficHotspots().then(setHotspots).catch(console.warn);
      trafficService.getIncidents().then(setIncidents).catch(console.warn);
    }
  }, [isTrafficActive]);

  const driverIcon = useMemo(() => createDriverIcon(vehicleMode), [vehicleMode]);
  const destinationIcon = useMemo(() => createDestinationIcon(vehicleMode), [vehicleMode]);
  const patientIcon = useMemo(() => createPatientIcon(), []);
  const demoBlockIcon = useMemo(() => createDemoBlockIcon(), []);

  const displayedFacilities = useMemo(() => {
    return facilities.filter((f) => {
      if (vehicleMode === 'ambulance') {
        return (
          f.facility_type === 'hospital' ||
          f.facility_type === 'ambulance_station' ||
          f.facility_type === 'veterinary_hospital'
        );
      } else {
        return f.facility_type === 'fire_station' || f.facility_type === 'hospital';
      }
    });
  }, [facilities, vehicleMode]);

  const activeRoute = routes[selectedRouteIndex];
  const trafficSegments = activeRoute?.traffic_segments || [];

  return (
    <div className="relative w-full h-full bg-navy-950">
      <MapContainer
        center={BENGALURU_CENTER}
        zoom={13}
        className={`w-full h-full z-10 ${isMapSelecting || isMapSelectingPatient ? 'cursor-crosshair' : ''}`}
        zoomControl={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
          className={isDarkMode ? 'dark-map-tiles' : ''}
        />

        {isTrafficActive && (
          <TileLayer
            key="tomtom-traffic-layer"
            url="/api/traffic/tile/{z}/{x}/{y}.png"
            opacity={0.85}
            zIndex={300}
            maxZoom={19}
          />
        )}

        <MapController
          driverLocation={driverLocation}
          patientLocation={patientLocation}
          destination={destination}
          routes={routes}
          secondaryLegRoute={secondaryLegRoute}
          selectedRouteIndex={selectedRouteIndex}
          onRecenterTrigger={recenterCount}
        />

        <MapClickHandler
          isMapSelecting={isMapSelecting}
          isMapSelectingPatient={isMapSelectingPatient}
          onMapClickDestination={onMapClickSetDestination}
          onMapClickPatient={onMapClickSetPatient}
        />

        {/* 1. Driver Location Marker */}
        <Marker
          position={[driverLocation.latitude, driverLocation.longitude]}
          icon={driverIcon}
          zIndexOffset={1000}
        >
          <Popup className="resqroute-popup">
            <div className="p-1 text-xs">
              <p className="font-bold text-white">Emergency Vehicle Location</p>
              <p className="text-[11px] text-slate-300">{driverLocation.label || 'Active Position'}</p>
              <p className="text-[10px] text-slate-400 font-mono mt-1">
                {driverLocation.latitude.toFixed(4)}, {driverLocation.longitude.toFixed(4)}
              </p>
            </div>
          </Popup>
        </Marker>

        {/* 1B. Patient Pickup Location Marker */}
        {patientLocation && (
          <Marker
            position={[patientLocation.latitude, patientLocation.longitude]}
            icon={patientIcon}
            zIndexOffset={950}
          >
            <Popup className="resqroute-popup">
              <div className="p-1 text-xs">
                <p className="font-bold text-sky-400">Patient Pickup Location</p>
                <p className="text-[11px] text-slate-200">{patientLocation.label || 'Emergency Scene'}</p>
                <p className="text-[10px] text-slate-400 font-mono mt-1">
                  {patientLocation.latitude.toFixed(4)}, {patientLocation.longitude.toFixed(4)}
                </p>
              </div>
            </Popup>
          </Marker>
        )}

        {/* 2. Destination Marker */}
        {destination && (
          <Marker
            position={[destination.latitude, destination.longitude]}
            icon={destinationIcon}
            zIndexOffset={900}
          >
            <Popup className="resqroute-popup">
              <div className="p-1 text-xs">
                <p className="font-bold text-emergency-red">Target Destination</p>
                <p className="text-[11px] text-slate-300">{destination.label || 'Incident Location'}</p>
                <p className="text-[10px] text-slate-400 font-mono mt-1">
                  {destination.latitude.toFixed(4)}, {destination.longitude.toFixed(4)}
                </p>
              </div>
            </Popup>
          </Marker>
        )}

        {/* 3. Facility Markers */}
        {displayedFacilities.map((facility) => {
          const icon = createFacilityIcon(facility.facility_type);
          return (
            <Marker
              key={facility.id}
              position={[facility.latitude, facility.longitude]}
              icon={icon}
            >
              <Popup className="resqroute-popup">
                <FacilityPopup
                  facility={facility}
                  onSetDestination={onSelectFacilityAsDestination}
                />
              </Popup>
            </Marker>
          );
        })}

        {/* 4. Live Congestion Hotspots */}
        {isTrafficActive &&
          hotspots.map((h) => {
            const icon = createHotspotIcon(h.traffic_level, h.current_speed_kmh);
            return (
              <Marker
                key={h.id}
                position={[h.lat, h.lon]}
                icon={icon}
                zIndexOffset={600}
              >
                <Popup className="resqroute-popup">
                  <div className="p-1.5 text-xs text-left min-w-[200px]">
                    <div className="flex items-center justify-between mb-1">
                      <p className="font-bold text-white">{h.name}</p>
                      <span
                        className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded ${
                          h.traffic_level === 'heavy'
                            ? 'bg-rose-950 text-rose-300 border border-rose-500/40'
                            : h.traffic_level === 'moderate'
                            ? 'bg-amber-950 text-amber-300 border border-amber-500/40'
                            : 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                        }`}
                      >
                        {h.traffic_level}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 mb-1">{h.corridor}</p>
                    <div className="grid grid-cols-2 gap-1 bg-navy-900 p-1.5 rounded border border-charcoal-700 text-[10px]">
                      <div>
                        <span className="text-slate-400 block">Current Speed</span>
                        <span className="font-bold text-white font-mono">{h.current_speed_kmh} km/h</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Normal Speed</span>
                        <span className="font-bold text-slate-300 font-mono">{h.free_flow_speed_kmh} km/h</span>
                      </div>
                    </div>
                    {h.delay_minutes > 0 && (
                      <p className="text-[10px] text-amber-400 mt-1">
                        Estimated delay: +{h.delay_minutes} min
                      </p>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}

        {/* 5. Real Live TomTom Traffic Incidents */}
        {isTrafficActive &&
          incidents.map((inc, idx) => (
            <Marker
              key={`inc-${idx}-${inc.lat}-${inc.lon}`}
              position={[inc.lat, inc.lon]}
              icon={createIncidentIcon(inc.is_closure)}
              zIndexOffset={700}
            >
              <Popup className="resqroute-popup">
                <div className="p-1 text-xs text-left max-w-[220px]">
                  <p className={`font-bold ${inc.is_closure ? 'text-rose-400' : 'text-amber-300'}`}>
                    {inc.is_closure ? 'Live Road Closure' : 'Live Traffic Incident'}
                  </p>
                  <p className="text-[11px] text-slate-200 mt-0.5">{inc.description}</p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Delay Severity: {inc.magnitude}/4 • Source: TomTom Live
                  </p>
                </div>
              </Popup>
            </Marker>
          ))}

        {/* 6. Secondary Leg Preview Polyline (e.g. Patient -> Hospital while driving to Patient) */}
        {secondaryLegRoute && (
          <Polyline
            positions={secondaryLegRoute.geometry.coordinates.map(
              (c) => [c[1], c[0]] as [number, number]
            )}
            pathOptions={{
              color: '#38BDF8',
              weight: 4,
              opacity: 0.75,
              dashArray: '8, 8',
            }}
          />
        )}

        {/* 6B. Demo Scenario: Blocked Short Routes + Longest Open Detour to Hospital A */}
        {rerouteScenario && (
          <>
            {rerouteScenario.blocked_short_routes.map((bRoute, idx) => {
              const coords = bRoute.geometry.coordinates;
              const latLngs = coords.map((c) => [c[1], c[0]] as [number, number]);
              const midPt = coords[Math.floor(coords.length / 2)];
              return (
                <React.Fragment key={`demo-blocked-${idx}`}>
                  <Polyline
                    positions={latLngs}
                    pathOptions={{
                      color: '#EF4444',
                      weight: 5,
                      opacity: 0.85,
                      dashArray: '8, 8',
                    }}
                  />
                  {midPt && (
                    <Marker position={[midPt[1], midPt[0]]} icon={demoBlockIcon} zIndexOffset={850}>
                      <Popup className="resqroute-popup">
                        <div className="p-1 text-xs">
                          <p className="font-bold text-rose-400">Blocked Short Route #{idx + 1}</p>
                          <p className="text-[10px] text-slate-300">
                            {bRoute.summary} ({bRoute.distance_km} km) — Closed in demo scenario
                          </p>
                        </div>
                      </Popup>
                    </Marker>
                  )}
                </React.Fragment>
              );
            })}

            {rerouteScenario.longest_open_route && (
              <Polyline
                positions={rerouteScenario.longest_open_route.geometry.coordinates.map(
                  (c) => [c[1], c[0]] as [number, number]
                )}
                pathOptions={{
                  color: '#F59E0B',
                  weight: 4,
                  opacity: 0.8,
                  dashArray: '6, 8',
                }}
              />
            )}

            <Marker
              position={[
                rerouteScenario.rerouted_hospital.latitude,
                rerouteScenario.rerouted_hospital.longitude,
              ]}
              icon={destinationIcon}
              zIndexOffset={960}
            >
              <Popup className="resqroute-popup">
                <div className="p-1 text-xs">
                  <p className="font-bold text-emerald-400">Rerouted: 2nd Closest Hospital</p>
                  <p className="text-[11px] text-white font-semibold">
                    {rerouteScenario.rerouted_hospital.facility_name}
                  </p>
                  <p className="text-[10px] text-slate-300 mt-0.5">
                    {rerouteScenario.rerouted_hospital.reason}
                  </p>
                </div>
              </Popup>
            </Marker>
          </>
        )}

        {/* 7. Alternative Route Polylines */}
        {routes.map((route, idx) => {
          if (idx === selectedRouteIndex) return null;
          const latLngs = route.geometry.coordinates.map(
            (c) => [c[1], c[0]] as [number, number]
          );
          return (
            <Polyline
              key={`alt-route-${idx}`}
              positions={latLngs}
              pathOptions={{
                color: '#64748B',
                weight: 4,
                opacity: 0.65,
                dashArray: '6, 8',
              }}
            />
          );
        })}

        {/* 8. Active Route Polylines with Real TomTom Traffic Section Colors */}
        {activeRoute && (
          <>
            {isTrafficActive && trafficSegments.length > 0 ? (
              trafficSegments.map((seg, sIdx) => {
                const segLatLngs = seg.coordinates.map(
                  (c) => [c[1], c[0]] as [number, number]
                );
                return (
                  <React.Fragment key={`traffic-seg-${sIdx}`}>
                    <Polyline
                      positions={segLatLngs}
                      pathOptions={{
                        color: hasDeviated ? '#EF4444' : seg.color,
                        weight: 12,
                        opacity: 0.35,
                      }}
                    />
                    <Polyline
                      positions={segLatLngs}
                      pathOptions={{
                        color: hasDeviated ? '#DC2626' : seg.color,
                        weight: 6,
                        opacity: 0.98,
                      }}
                    />
                  </React.Fragment>
                );
              })
            ) : (
              <>
                <Polyline
                  positions={activeRoute.geometry.coordinates.map(
                    (c) => [c[1], c[0]] as [number, number]
                  )}
                  pathOptions={{
                    color: hasDeviated ? '#EF4444' : vehicleMode === 'ambulance' ? '#EF4444' : '#3B82F6',
                    weight: 10,
                    opacity: 0.35,
                  }}
                />
                <Polyline
                  positions={activeRoute.geometry.coordinates.map(
                    (c) => [c[1], c[0]] as [number, number]
                  )}
                  pathOptions={{
                    color: hasDeviated ? '#DC2626' : '#10B981',
                    weight: 5,
                    opacity: 0.95,
                  }}
                />
              </>
            )}
          </>
        )}
      </MapContainer>

      {/* Short-Road Blockage Demo Reroute Banner */}
      {rerouteScenario && (
        <div className="absolute top-4 left-4 right-44 z-30 bg-navy-950/95 backdrop-blur-md border-2 border-amber-500 rounded-xl p-3 shadow-2xl flex items-start space-x-2.5 text-left">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5 animate-pulse" />
          <div>
            <p className="text-xs font-extrabold text-amber-300 uppercase tracking-wide">
              Short Roads to {rerouteScenario.original_hospital_name} Blocked — Rerouted to 2nd Closest Hospital
            </p>
            <p className="text-[11px] text-slate-200 mt-0.5">{rerouteScenario.summary}</p>
          </div>
        </div>
      )}

      {/* Auto-Triage Banner when all direct routes are closed by live road closures */}
      {allRoutesBlocked && triageDiversion && (
        <div className="absolute top-4 left-4 right-44 z-30 bg-rose-950/95 backdrop-blur-md border-2 border-rose-500 rounded-xl p-3 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start space-x-2.5 text-left">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5 animate-pulse" />
            <div>
              <p className="text-xs font-extrabold text-white uppercase tracking-wide">
                CRITICAL: Direct Corridor Closed — Auto-Triage Active
              </p>
              <p className="text-[11px] text-rose-200 mt-0.5">{triageDiversion.reason}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAcceptTriageDiversion(triageDiversion)}
            className="shrink-0 px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg text-xs font-extrabold flex items-center space-x-1.5 shadow-lg transition-colors"
          >
            <Navigation className="w-3.5 h-3.5 fill-slate-950" />
            <span>Divert to {triageDiversion.facility_name.split('(')[0].trim()}</span>
          </button>
        </div>
      )}

      {/* Floating Map Controls Toolbar (Top Right) */}
      <div className="absolute right-4 top-4 z-20 flex flex-col space-y-2">
        <button
          type="button"
          onClick={onToggleTraffic}
          className={`px-3 py-2 rounded-xl backdrop-blur-md border text-xs font-bold flex items-center space-x-2 shadow-2xl transition-all ${
            isTrafficActive
              ? 'bg-emerald-950/90 border-emerald-500/80 text-emerald-300 ring-2 ring-emerald-500/30'
              : 'bg-navy-900/90 border-charcoal-700 text-slate-400 hover:text-white hover:bg-charcoal-800'
          }`}
          title="Toggle Live TomTom Traffic Flow & Incidents"
        >
          <Activity className={`w-4 h-4 ${isTrafficActive ? 'text-emerald-400 animate-pulse' : 'text-slate-400'}`} />
          <span>Traffic {isTrafficActive ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      {/* Floating Recenter Button */}
      <div className="absolute right-4 bottom-24 z-20 flex flex-col space-y-2">
        <button
          type="button"
          onClick={() => setRecenterCount((c) => c + 1)}
          className="w-10 h-10 rounded-xl bg-navy-900/90 backdrop-blur-md border border-charcoal-700 text-slate-200 hover:text-white hover:bg-charcoal-800 flex items-center justify-center shadow-xl transition-all"
          title="Recenter on Driver Position"
        >
          <Crosshair className="w-5 h-5 text-blue-400" />
        </button>
      </div>

      {/* Traffic Flow Legend (Bottom Left) */}
      {isTrafficActive && (
        <div className="absolute left-4 bottom-4 z-20 bg-navy-950/90 backdrop-blur-md border border-charcoal-800 rounded-xl p-2.5 text-xs text-white shadow-2xl flex flex-col sm:flex-row items-start sm:items-center space-y-1 sm:space-y-0 sm:space-x-4 select-none">
          <div className="flex items-center space-x-1.5 text-[11px] font-bold text-slate-300">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            <span>Live Traffic:</span>
          </div>

          <div className="flex items-center space-x-3 text-[10px] font-semibold">
            <div className="flex items-center space-x-1">
              <span className="w-3 h-3 rounded-full bg-emerald-500 border border-emerald-300"></span>
              <span className="text-slate-300">Free Flow</span>
            </div>

            <div className="flex items-center space-x-1">
              <span className="w-3 h-3 rounded-full bg-amber-500 border border-amber-300"></span>
              <span className="text-slate-300">Moderate</span>
            </div>

            <div className="flex items-center space-x-1">
              <span className="w-3 h-3 rounded-full bg-rose-600 border border-rose-400 animate-pulse"></span>
              <span className="text-rose-300 font-bold">Heavy Jam</span>
            </div>

            {patientLocation && (
              <div className="flex items-center space-x-1 pl-2 border-l border-charcoal-700">
                <span className="w-4 h-0.5 border-t-2 border-dashed border-sky-400"></span>
                <span className="text-sky-300">Next Leg</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
