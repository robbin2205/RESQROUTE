import { useState, useEffect, useRef, useCallback } from 'react';
import { RouteAlternative, VehicleMode } from '../types/route';
import { routingService } from '../services/routing';
import { formatEtaClock } from '../utils/formatters';

interface UseNavigationProps {
  currentLat: number;
  currentLng: number;
  vehicleMode: VehicleMode;
  onRerouteComplete?: (newRoute: RouteAlternative) => void;
}

export function useNavigation({
  currentLat,
  currentLng,
  vehicleMode,
  onRerouteComplete,
}: UseNavigationProps) {
  const [isNavigating, setIsNavigating] = useState(false);
  const [activeRoute, setActiveRoute] = useState<RouteAlternative | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [remainingDistanceKm, setRemainingDistanceKm] = useState(0);
  const [remainingDurationMin, setRemainingDurationMin] = useState(0);
  const [etaTimeFormatted, setEtaTimeFormatted] = useState('');
  const [hasDeviated, setHasDeviated] = useState(false);
  const [deviationDistanceMeters, setDeviationDistanceMeters] = useState(0);
  const [isRecalculating, setIsRecalculating] = useState(false);

  const deviationCheckTimer = useRef<number | null>(null);

  const startNavigation = useCallback((route: RouteAlternative) => {
    setActiveRoute(route);
    setIsNavigating(true);
    setCurrentStepIndex(0);
    setRemainingDistanceKm(route.distance_km);
    setRemainingDurationMin(route.duration_minutes);
    setEtaTimeFormatted(formatEtaClock(route.duration_minutes));
    setHasDeviated(false);
    setDeviationDistanceMeters(0);
  }, []);

  const endNavigation = useCallback(() => {
    setIsNavigating(false);
    setActiveRoute(null);
    setCurrentStepIndex(0);
    setHasDeviated(false);
    if (deviationCheckTimer.current) {
      clearInterval(deviationCheckTimer.current);
      deviationCheckTimer.current = null;
    }
  }, []);

  // Check deviation from active route
  const checkDeviation = useCallback(async () => {
    if (!isNavigating || !activeRoute || isRecalculating) return;

    try {
      const res = await routingService.checkRouteDeviation(
        currentLat,
        currentLng,
        activeRoute.geometry,
        100
      );

      setDeviationDistanceMeters(res.distance_from_route_meters);
      setHasDeviated(res.is_deviated);
    } catch (e) {
      console.warn('Failed to check route deviation:', e);
    }
  }, [isNavigating, activeRoute, isRecalculating, currentLat, currentLng]);

  // Recalculate route when deviated
  const recalculateRoute = useCallback(
    async (destLat: number, destLng: number) => {
      if (!isNavigating || isRecalculating) return;

      setIsRecalculating(true);
      try {
        const response = await routingService.calculateRoutes(
          currentLat,
          currentLng,
          destLat,
          destLng,
          vehicleMode
        );

        if (response.routes.length > 0) {
          const newRoute = response.routes[0];
          setActiveRoute(newRoute);
          setRemainingDistanceKm(newRoute.distance_km);
          setRemainingDurationMin(newRoute.duration_minutes);
          setEtaTimeFormatted(formatEtaClock(newRoute.duration_minutes));
          setHasDeviated(false);
          setCurrentStepIndex(0);
          if (onRerouteComplete) {
            onRerouteComplete(newRoute);
          }
        }
      } catch (err) {
        console.error('Failed to recalculate route:', err);
      } finally {
        setIsRecalculating(false);
      }
    },
    [isNavigating, isRecalculating, currentLat, currentLng, vehicleMode, onRerouteComplete]
  );

  // Periodically check deviation while navigating
  useEffect(() => {
    if (isNavigating) {
      deviationCheckTimer.current = window.setInterval(() => {
        checkDeviation();
      }, 5000);
    } else {
      if (deviationCheckTimer.current) {
        clearInterval(deviationCheckTimer.current);
        deviationCheckTimer.current = null;
      }
    }
    return () => {
      if (deviationCheckTimer.current) {
        clearInterval(deviationCheckTimer.current);
      }
    };
  }, [isNavigating, checkDeviation]);

  return {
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
  };
}
