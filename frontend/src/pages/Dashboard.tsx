import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from '../components/Header';
import { Sidebar, DispatchLeg } from '../components/Sidebar';
import { MapView } from '../components/MapView';
import { NavigationPanel } from '../components/NavigationPanel';
import { ProviderStatus } from '../components/ProviderStatus';
import { AddHospitalModal } from '../components/AddHospitalModal';
import { useGeolocation } from '../hooks/useGeolocation';
import { useNavigation } from '../hooks/useNavigation';
import { routingService } from '../services/routing';
import { facilitiesService } from '../services/facilities';
import { trafficService } from '../services/traffic';
import { VehicleMode, RouteAlternative, LatLng, TriageDiversion, HospitalRerouteScenario } from '../types/route';
import { Facility } from '../types/facility';
import { FIRE_STATION_DEPOTS } from '../utils/coordinates';

export const Dashboard: React.FC = () => {
  const [vehicleMode, setVehicleMode] = useState<VehicleMode>('ambulance');

  const [patientLocation, setPatientLocation] = useState<LatLng | null>(null);
  const [activeLeg, setActiveLeg] = useState<DispatchLeg>('to_hospital');

  const [destination, setDestination] = useState<LatLng | null>({
    latitude: 12.9392,
    longitude: 77.5959,
    label: 'NIMHANS Trauma Care',
  });

  // Leg 1 (Driver -> Patient) & Leg 2 (Patient -> Hospital) or Direct (Driver -> Hospital)
  const [leg1Routes, setLeg1Routes] = useState<RouteAlternative[]>([]);
  const [leg2Routes, setLeg2Routes] = useState<RouteAlternative[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState<number>(0);
  const [isLoadingRoutes, setIsLoadingRoutes] = useState<boolean>(false);
  const [trafficAvailable, setTrafficAvailable] = useState<boolean>(true);
  const [activeProviderName, setActiveProviderName] = useState<string>('TomTom Live Traffic-Aware Routing');
  const [allRoutesBlocked, setAllRoutesBlocked] = useState<boolean>(false);
  const [triageDiversion, setTriageDiversion] = useState<TriageDiversion | null>(null);

  // Short-road blockage demo switch & reroute scenario state
  const [simulateShortRoadBlocks, setSimulateShortRoadBlocks] = useState<boolean>(false);
  const [rerouteScenario, setRerouteScenario] = useState<HospitalRerouteScenario | null>(null);

  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [nearbyFacilities, setNearbyFacilities] = useState<Facility[]>([]);

  const [isMapSelecting, setIsMapSelecting] = useState<boolean>(false);
  const [isMapSelectingPatient, setIsMapSelectingPatient] = useState<boolean>(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState<boolean>(false);
  const [isAddHospitalOpen, setIsAddHospitalOpen] = useState<boolean>(false);
  const [isTrafficActive, setIsTrafficActive] = useState<boolean>(true);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('resqroute-theme') !== 'light';
  });

  useEffect(() => {
    const theme = isDarkMode ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('resqroute-theme', theme);
  }, [isDarkMode]);

  const {
    coords: driverCoords,
    status: gpsStatus,
    isDemoMode,
    requestDeviceLocation,
    setDemoLocation,
    setManualOrigin,
  } = useGeolocation(0);

  const displayedRoutes =
    vehicleMode === 'ambulance' && patientLocation
      ? activeLeg === 'to_patient'
        ? leg1Routes
        : leg2Routes
      : leg2Routes;

  const secondaryLegRoute =
    vehicleMode === 'ambulance' && patientLocation
      ? activeLeg === 'to_patient'
        ? leg2Routes[0] || null
        : leg1Routes[0] || null
      : null;

  const {
    isNavigating,
    activeRoute,
    currentStepIndex,
    remainingDistanceKm,
    remainingDurationMin,
    etaTimeFormatted,
    hasDeviated,
    deviationDistanceMeters,
    isRecalculating,
    startNavigation,
    endNavigation,
    recalculateRoute,
  } = useNavigation({
    currentLat: driverCoords.latitude,
    currentLng: driverCoords.longitude,
    vehicleMode,
    onRerouteComplete: (newRoute) => {
      if (patientLocation && activeLeg === 'to_patient') {
        setLeg1Routes([newRoute]);
      } else {
        setLeg2Routes([newRoute]);
      }
      setSelectedRouteIndex(0);
    },
  });

  const loadFacilities = useCallback(async () => {
    try {
      const data = await facilitiesService.getFacilities();
      setFacilities(data.facilities);
    } catch (err) {
      console.warn('Failed to load emergency facilities:', err);
    }
  }, []);

  const loadNearbyFacilities = useCallback(async () => {
    try {
      const refLat = patientLocation ? patientLocation.latitude : driverCoords.latitude;
      const refLng = patientLocation ? patientLocation.longitude : driverCoords.longitude;
      const nearby = await facilitiesService.getNearbyFacilities(
        refLat,
        refLng,
        undefined,
        35,
        75
      );
      setNearbyFacilities(nearby);
    } catch (err) {
      console.warn('Failed to load nearby facilities:', err);
    }
  }, [driverCoords.latitude, driverCoords.longitude, patientLocation]);

  const checkTrafficStatus = useCallback(async () => {
    try {
      const status = await trafficService.getStatus();
      setTrafficAvailable(status.providers.tomtom.configured);
      setActiveProviderName(status.active_traffic_provider);
    } catch (err) {
      console.warn('Traffic status check error:', err);
    }
  }, []);

  const computeMissionRoutes = useCallback(
    async (
      originLat: number,
      originLng: number,
      patient: LatLng | null,
      dest: LatLng | null,
      mode: VehicleMode,
      blockShortRoads: boolean = false
    ) => {
      if (!patient && !dest) {
        setLeg1Routes([]);
        setLeg2Routes([]);
        setRerouteScenario(null);
        return;
      }

      setIsLoadingRoutes(true);
      try {
        if (mode === 'ambulance' && patient) {
          const leg1Promise = routingService.calculateRoutes(
            originLat,
            originLng,
            patient.latitude,
            patient.longitude,
            mode
          );
          const leg2Promise = dest
            ? routingService.calculateRoutes(
                patient.latitude,
                patient.longitude,
                dest.latitude,
                dest.longitude,
                mode,
                undefined,
                blockShortRoads,
                dest.label
              )
            : Promise.resolve(null);

          const [res1, res2] = await Promise.all([leg1Promise, leg2Promise]);
          setLeg1Routes(res1.routes);
          setLeg2Routes(res2 ? res2.routes : []);
          setSelectedRouteIndex(res1.selected_route_index || 0);
          setTrafficAvailable(res1.traffic_available);
          setActiveProviderName(res1.provider);
          setAllRoutesBlocked(Boolean(res1.all_routes_blocked || res2?.all_routes_blocked));
          setTriageDiversion(res2?.triage_diversion || res1.triage_diversion || null);
          setRerouteScenario(res2?.hospital_reroute_scenario || null);
        } else if (dest) {
          const res = await routingService.calculateRoutes(
            originLat,
            originLng,
            dest.latitude,
            dest.longitude,
            mode,
            undefined,
            blockShortRoads,
            dest.label
          );
          setLeg1Routes([]);
          setLeg2Routes(res.routes);
          setSelectedRouteIndex(res.selected_route_index || 0);
          setTrafficAvailable(res.traffic_available);
          setActiveProviderName(res.provider);
          setAllRoutesBlocked(Boolean(res.all_routes_blocked));
          setTriageDiversion(res.triage_diversion || null);
          setRerouteScenario(res.hospital_reroute_scenario || null);
        }
      } catch (err) {
        console.error('Failed to calculate mission routes:', err);
        setLeg1Routes([]);
        setLeg2Routes([]);
        setRerouteScenario(null);
      } finally {
        setIsLoadingRoutes(false);
      }
    },
    []
  );

  const isInitialMounted = useRef(false);
  useEffect(() => {
    if (!isInitialMounted.current) {
      isInitialMounted.current = true;
      loadFacilities();
      checkTrafficStatus();
      computeMissionRoutes(
        driverCoords.latitude,
        driverCoords.longitude,
        null,
        { latitude: 12.9392, longitude: 77.5959, label: 'NIMHANS Trauma Care' },
        'ambulance',
        false
      );
    }
  }, [computeMissionRoutes, driverCoords.latitude, driverCoords.longitude, loadFacilities, checkTrafficStatus]);

  useEffect(() => {
    loadNearbyFacilities();
  }, [loadNearbyFacilities]);

  const handleModeChange = (mode: VehicleMode) => {
    setVehicleMode(mode);
    setAllRoutesBlocked(false);
    setTriageDiversion(null);
    setSimulateShortRoadBlocks(false);
    setRerouteScenario(null);
    setIsMapSelecting(false);
    setIsMapSelectingPatient(false);
    if (mode === 'fire_service') {
      setPatientLocation(null);
      setActiveLeg('to_hospital');
      const fireStation = FIRE_STATION_DEPOTS[0];
      setDemoLocation(fireStation);

      const fireIncident: LatLng = {
        latitude: 12.9815,
        longitude: 77.6080,
        label: 'Commercial St. Textile Market Fire',
      };
      setDestination(fireIncident);
      computeMissionRoutes(fireStation.latitude, fireStation.longitude, null, fireIncident, 'fire_service', false);
    } else {
      const ambOrigin = {
        name: 'Kempegowda Bus Station (Majestic)',
        latitude: 12.9772,
        longitude: 77.5724,
      };
      setDemoLocation(ambOrigin);

      const hospitalDest: LatLng = {
        latitude: 12.9392,
        longitude: 77.5959,
        label: 'NIMHANS Trauma Care',
      };
      setDestination(hospitalDest);
      computeMissionRoutes(ambOrigin.latitude, ambOrigin.longitude, null, hospitalDest, 'ambulance', false);
    }
  };

  const handleSelectPatient = (patient: LatLng) => {
    setPatientLocation(patient);
    setIsMapSelectingPatient(false);
    setActiveLeg('to_patient');
    computeMissionRoutes(driverCoords.latitude, driverCoords.longitude, patient, destination, vehicleMode, simulateShortRoadBlocks);
  };

  const handleClearPatient = () => {
    setPatientLocation(null);
    setActiveLeg('to_hospital');
    setLeg1Routes([]);
    computeMissionRoutes(driverCoords.latitude, driverCoords.longitude, null, destination, vehicleMode, simulateShortRoadBlocks);
  };

  const handleConfirmPatientPickup = () => {
    if (!patientLocation || !destination) return;
    setManualOrigin(
      patientLocation.latitude,
      patientLocation.longitude,
      `Picked Up at ${patientLocation.label || 'Patient Scene'}`
    );
    setPatientLocation(null);
    setActiveLeg('to_hospital');
    computeMissionRoutes(patientLocation.latitude, patientLocation.longitude, null, destination, 'ambulance', simulateShortRoadBlocks);
  };

  const handleSelectDestination = (dest: LatLng) => {
    setDestination(dest);
    setIsMapSelecting(false);
    computeMissionRoutes(driverCoords.latitude, driverCoords.longitude, patientLocation, dest, vehicleMode, simulateShortRoadBlocks);
  };

  const handleClearDestination = () => {
    setDestination(null);
    setLeg2Routes([]);
    setAllRoutesBlocked(false);
    setTriageDiversion(null);
    setSimulateShortRoadBlocks(false);
    setRerouteScenario(null);
    if (patientLocation) {
      setActiveLeg('to_patient');
    }
    if (isNavigating) {
      endNavigation();
    }
  };

  const handleToggleShortRoadBlocks = () => {
    const nextState = !simulateShortRoadBlocks;
    setSimulateShortRoadBlocks(nextState);
    if (patientLocation && destination) {
      setActiveLeg('to_hospital');
    }
    computeMissionRoutes(driverCoords.latitude, driverCoords.longitude, patientLocation, destination, vehicleMode, nextState);
  };

  const handleHospitalAdded = async (newFacility: Facility) => {
    await loadFacilities();
    await loadNearbyFacilities();
    const dest: LatLng = {
      latitude: newFacility.latitude,
      longitude: newFacility.longitude,
      label: newFacility.facility_name,
    };
    setDestination(dest);
    if (patientLocation) {
      setActiveLeg('to_hospital');
    }
    computeMissionRoutes(driverCoords.latitude, driverCoords.longitude, patientLocation, dest, vehicleMode, simulateShortRoadBlocks);
  };

  const handleSelectFacility = (facility: Facility) => {
    if (vehicleMode === 'fire_service' && facility.facility_type === 'fire_station') {
      setManualOrigin(facility.latitude, facility.longitude, facility.facility_name);
      if (destination) {
        computeMissionRoutes(facility.latitude, facility.longitude, null, destination, 'fire_service', false);
      }
    } else {
      const dest: LatLng = {
        latitude: facility.latitude,
        longitude: facility.longitude,
        label: facility.facility_name,
      };
      handleSelectDestination(dest);
    }
  };

  const handleMapClickSetDestination = (coords: { lat: number; lng: number }) => {
    const dest: LatLng = {
      latitude: coords.lat,
      longitude: coords.lng,
      label: vehicleMode === 'fire_service'
        ? `Fire Incident Scene (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
        : `Emergency Target (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
    };
    handleSelectDestination(dest);
  };

  const handleMapClickSetPatient = (coords: { lat: number; lng: number }) => {
    const patient: LatLng = {
      latitude: coords.lat,
      longitude: coords.lng,
      label: `Patient Pickup (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
    };
    handleSelectPatient(patient);
  };

  const handleAcceptTriageDiversion = (diversion: TriageDiversion) => {
    const newDest: LatLng = {
      latitude: diversion.latitude,
      longitude: diversion.longitude,
      label: diversion.facility_name,
    };
    setDestination(newDest);
    computeMissionRoutes(driverCoords.latitude, driverCoords.longitude, patientLocation, newDest, vehicleMode, false);
  };

  const handleStartNavigation = () => {
    if (displayedRoutes.length > 0 && displayedRoutes[selectedRouteIndex]) {
      startNavigation(displayedRoutes[selectedRouteIndex]);
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-navy-950 overflow-hidden">
      <Header
        vehicleMode={vehicleMode}
        gpsStatus={gpsStatus}
        trafficAvailable={trafficAvailable}
        activeProviderName={activeProviderName}
        onOpenStatusModal={() => setIsStatusModalOpen(true)}
        isDarkMode={isDarkMode}
        onToggleTheme={() => setIsDarkMode((prev) => !prev)}
      />

      <div className="flex-1 flex flex-col md:flex-row relative overflow-hidden">
        <Sidebar
          vehicleMode={vehicleMode}
          onModeChange={handleModeChange}
          gpsStatus={gpsStatus}
          driverCoords={driverCoords}
          isDemoMode={isDemoMode}
          onRequestDeviceLocation={requestDeviceLocation}
          onSelectDemoLocation={(loc) => {
            setDemoLocation(loc);
            computeMissionRoutes(loc.latitude, loc.longitude, patientLocation, destination, vehicleMode, simulateShortRoadBlocks);
          }}
          patientLocation={patientLocation}
          onSelectPatient={handleSelectPatient}
          onClearPatient={handleClearPatient}
          isMapSelectingPatient={isMapSelectingPatient}
          onToggleMapSelectingPatient={() => {
            setIsMapSelecting(false);
            setIsMapSelectingPatient((prev) => !prev);
          }}
          activeLeg={activeLeg}
          onSelectLeg={(leg) => {
            setActiveLeg(leg);
            setSelectedRouteIndex(0);
          }}
          onConfirmPatientPickup={handleConfirmPatientPickup}
          leg1BestRoute={leg1Routes[0] || null}
          leg2BestRoute={leg2Routes[0] || null}
          destination={destination}
          onSelectDestination={handleSelectDestination}
          onClearDestination={handleClearDestination}
          isMapSelecting={isMapSelecting}
          onToggleMapSelecting={() => {
            setIsMapSelectingPatient(false);
            setIsMapSelecting((prev) => !prev);
          }}
          routes={displayedRoutes}
          selectedRouteIndex={selectedRouteIndex}
          onSelectRouteIndex={setSelectedRouteIndex}
          isLoadingRoutes={isLoadingRoutes}
          onStartNavigation={handleStartNavigation}
          nearbyFacilities={nearbyFacilities}
          onSelectFacility={handleSelectFacility}
          isNavigating={isNavigating}
          onOpenStatusModal={() => setIsStatusModalOpen(true)}
          onOpenAddHospital={() => setIsAddHospitalOpen(true)}
          simulateShortRoadBlocks={simulateShortRoadBlocks}
          onToggleShortRoadBlocks={handleToggleShortRoadBlocks}
          rerouteScenario={rerouteScenario}
        />

        <main className="flex-1 relative h-full">
          <MapView
            driverLocation={driverCoords}
            patientLocation={patientLocation}
            destination={destination}
            vehicleMode={vehicleMode}
            facilities={facilities}
            routes={displayedRoutes}
            secondaryLegRoute={secondaryLegRoute}
            selectedRouteIndex={selectedRouteIndex}
            onSelectFacilityAsDestination={handleSelectFacility}
            onMapClickSetDestination={handleMapClickSetDestination}
            onMapClickSetPatient={handleMapClickSetPatient}
            isMapSelecting={isMapSelecting}
            isMapSelectingPatient={isMapSelectingPatient}
            hasDeviated={hasDeviated}
            isTrafficActive={isTrafficActive}
            onToggleTraffic={() => setIsTrafficActive((prev) => !prev)}
            allRoutesBlocked={allRoutesBlocked}
            triageDiversion={triageDiversion}
            onAcceptTriageDiversion={handleAcceptTriageDiversion}
            rerouteScenario={rerouteScenario}
            isDarkMode={isDarkMode}
          />
        </main>
      </div>

      {isNavigating && activeRoute && (
        <NavigationPanel
          vehicleMode={vehicleMode}
          activeRoute={activeRoute}
          currentStepIndex={currentStepIndex}
          remainingDistanceKm={remainingDistanceKm}
          remainingDurationMin={remainingDurationMin}
          etaTimeFormatted={etaTimeFormatted}
          hasDeviated={hasDeviated}
          deviationDistanceMeters={deviationDistanceMeters}
          isRecalculating={isRecalculating}
          onEndNavigation={endNavigation}
          onTriggerRecalculate={() => {
            const target = activeLeg === 'to_patient' && patientLocation ? patientLocation : destination;
            if (target) recalculateRoute(target.latitude, target.longitude);
          }}
        />
      )}

      <ProviderStatus
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        gpsStatus={gpsStatus}
        gpsCoords={driverCoords}
      />

      <AddHospitalModal
        isOpen={isAddHospitalOpen}
        onClose={() => setIsAddHospitalOpen(false)}
        onHospitalAdded={handleHospitalAdded}
      />
    </div>
  );
};
