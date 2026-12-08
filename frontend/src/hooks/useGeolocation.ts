import { useState, useEffect, useCallback, useRef } from 'react';
import { DEMO_PRESET_LOCATIONS } from '../utils/coordinates';

export type GpsStatus = 'acquiring' | 'connected' | 'denied' | 'unavailable' | 'demo';

export interface LocationCoords {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  speed?: number | null;
  heading?: number | null;
  timestamp: number;
  label?: string;
}

export function useGeolocation(initialDemoIndex: number = 0) {
  const [coords, setCoords] = useState<LocationCoords>({
    latitude: DEMO_PRESET_LOCATIONS[initialDemoIndex].latitude,
    longitude: DEMO_PRESET_LOCATIONS[initialDemoIndex].longitude,
    timestamp: Date.now(),
    label: DEMO_PRESET_LOCATIONS[initialDemoIndex].name,
  });

  const [status, setStatus] = useState<GpsStatus>('demo');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(true);
  const watchIdRef = useRef<number | null>(null);

  // Request actual device GPS
  const requestDeviceLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setStatus('unavailable');
      setErrorMessage('Browser does not support Geolocation API.');
      return;
    }

    setStatus('acquiring');
    setErrorMessage(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          speed: position.coords.speed,
          heading: position.coords.heading,
          timestamp: position.timestamp,
          label: 'Live Device GPS',
        });
        setStatus('connected');
        setIsDemoMode(false);
      },
      (error) => {
        console.warn('Geolocation error:', error.message);
        if (error.code === error.PERMISSION_DENIED) {
          setStatus('denied');
          setErrorMessage('Location permission denied by user. Reverting to Bengaluru Demo Mode.');
        } else {
          setStatus('unavailable');
          setErrorMessage(`GPS unavailable (${error.message}). Reverting to Bengaluru Demo Mode.`);
        }
        // Fallback to default demo location
        setIsDemoMode(true);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 5000,
      }
    );
  }, []);

  // Watch position during active tracking
  const startWatching = useCallback(() => {
    if (isDemoMode || !('geolocation' in navigator)) return;

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        setCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          speed: position.coords.speed,
          heading: position.coords.heading,
          timestamp: position.timestamp,
          label: 'Live Device GPS (Continuous)',
        });
        setStatus('connected');
      },
      (error) => {
        console.warn('WatchPosition error:', error.message);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 3000,
      }
    );
  }, [isDemoMode]);

  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  // Switch to predefined Demo location
  const setDemoLocation = useCallback((demoLocation: typeof DEMO_PRESET_LOCATIONS[0]) => {
    stopWatching();
    setIsDemoMode(true);
    setStatus('demo');
    setErrorMessage(null);
    setCoords({
      latitude: demoLocation.latitude,
      longitude: demoLocation.longitude,
      accuracy: 10,
      timestamp: Date.now(),
      label: `Demo: ${demoLocation.name}`,
    });
  }, [stopWatching]);

  // Set manual coordinates on map click
  const setManualOrigin = useCallback((lat: number, lng: number, label: string = 'Manually Selected Origin') => {
    stopWatching();
    setIsDemoMode(true);
    setStatus('demo');
    setErrorMessage(null);
    setCoords({
      latitude: lat,
      longitude: lng,
      accuracy: null,
      timestamp: Date.now(),
      label,
    });
  }, [stopWatching]);

  useEffect(() => {
    return () => {
      stopWatching();
    };
  }, [stopWatching]);

  return {
    coords,
    status,
    errorMessage,
    isDemoMode,
    requestDeviceLocation,
    startWatching,
    stopWatching,
    setDemoLocation,
    setManualOrigin,
  };
}

