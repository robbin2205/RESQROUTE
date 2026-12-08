import React from 'react';
import { RouteAlternative, VehicleMode } from '../types/route';
import {
  Compass,
  AlertTriangle,
  Square,
  RotateCcw,
} from 'lucide-react';
import { formatDistance, formatDuration } from '../utils/formatters';

interface NavigationPanelProps {
  vehicleMode: VehicleMode;
  activeRoute: RouteAlternative;
  currentStepIndex: number;
  remainingDistanceKm: number;
  remainingDurationMin: number;
  etaTimeFormatted: string;
  hasDeviated: boolean;
  deviationDistanceMeters: number;
  isRecalculating: boolean;
  onEndNavigation: () => void;
  onTriggerRecalculate: () => void;
}

export const NavigationPanel: React.FC<NavigationPanelProps> = ({
  vehicleMode,
  activeRoute,
  currentStepIndex,
  remainingDistanceKm,
  remainingDurationMin,
  etaTimeFormatted,
  hasDeviated,
  deviationDistanceMeters,
  isRecalculating,
  onEndNavigation,
  onTriggerRecalculate,
}) => {
  const currentStep = activeRoute.steps[currentStepIndex];
  const nextStep = activeRoute.steps[currentStepIndex + 1];
  const isAmbulance = vehicleMode === 'ambulance';

  return (
    <div className="bg-navy-950/95 backdrop-blur-md border-t-2 border-emerald-500 shadow-2xl p-3 sm:p-4 text-white z-30 transition-all select-none">
      {/* Route Deviation Banner */}
      {hasDeviated && (
        <div className="mb-3 p-2.5 bg-rose-950/90 border border-rose-500/80 rounded-xl flex items-center justify-between animate-pulse">
          <div className="flex items-center space-x-2 text-rose-300 text-xs">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <div>
              <p className="font-bold">Route Deviation Detected ({deviationDistanceMeters.toFixed(0)}m off course)</p>
              <p className="text-[11px] text-rose-300/80">Vehicle appears to have moved away from active path.</p>
            </div>
          </div>
          <button
            type="button"
            disabled={isRecalculating}
            onClick={onTriggerRecalculate}
            className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold transition-colors flex items-center space-x-1 shadow"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${isRecalculating ? 'animate-spin' : ''}`} />
            <span>{isRecalculating ? 'Recalculating...' : 'Recalculate'}</span>
          </button>
        </div>
      )}

      {/* Main Guidance HUD */}
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        {/* Next Maneuver Section */}
        <div className="flex items-center space-x-3 min-w-0 flex-1">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-white shadow-lg shrink-0 ${
              isAmbulance ? 'bg-emergency-red' : 'bg-emergency-blue'
            }`}
          >
            <Compass className="w-7 h-7" />
          </div>

          <div className="min-w-0 flex-1 text-left">
            {currentStep ? (
              <>
                <p className="text-sm sm:text-base font-extrabold text-white truncate leading-snug">
                  {currentStep.instruction}
                </p>
                <div className="flex items-center space-x-2 text-xs text-slate-400">
                  <span>In {formatDistance(currentStep.distance_meters / 1000)}</span>
                  {nextStep && (
                    <>
                      <span>•</span>
                      <span className="truncate text-slate-500">Then: {nextStep.instruction}</span>
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                <p className="text-sm sm:text-base font-extrabold text-white truncate">
                  Proceed along {activeRoute.summary}
                </p>
                <p className="text-xs text-slate-400">Follow indicated emergency corridor</p>
              </>
            )}
          </div>
        </div>

        {/* Telemetry Stats: Remaining Duration, Distance, Clock ETA */}
        <div className="flex items-center space-x-4 sm:space-x-6 shrink-0 justify-between md:justify-end border-t md:border-t-0 border-charcoal-800 pt-2 md:pt-0">
          <div className="text-left">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Remaining
            </span>
            <span className="text-xl sm:text-2xl font-black text-emerald-400">
              {formatDuration(remainingDurationMin)}
            </span>
          </div>

          <div className="text-left">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Distance
            </span>
            <span className="text-xl sm:text-2xl font-black text-white">
              {formatDistance(remainingDistanceKm)}
            </span>
          </div>

          <div className="text-left">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              ETA
            </span>
            <span className="text-xl sm:text-2xl font-black text-blue-400">
              {etaTimeFormatted || '--:--'}
            </span>
          </div>

          <div className="text-left hidden lg:block">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Live Traffic
            </span>
            <span
              className={`text-xs font-extrabold px-2 py-0.5 rounded border inline-block ${
                activeRoute.traffic_level === 'heavy'
                  ? 'bg-rose-950 text-rose-300 border-rose-500/50'
                  : activeRoute.traffic_level === 'moderate'
                  ? 'bg-amber-950 text-amber-300 border-amber-500/50'
                  : 'bg-emerald-950 text-emerald-300 border-emerald-500/50'
              }`}
            >
              {activeRoute.traffic_level === 'heavy'
                ? 'Heavy Delays'
                : activeRoute.traffic_level === 'moderate'
                ? 'Moderate'
                : 'Free Flow'}
            </span>
          </div>

          {/* End Navigation Button */}
          <div className="flex items-center space-x-2 pl-2">
            <button
              type="button"
              onClick={onEndNavigation}
              className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center space-x-1.5 transition-colors shadow-lg shadow-rose-950/50"
              title="Stop emergency navigation"
            >
              <Square className="w-3.5 h-3.5 fill-white" />
              <span>End Run</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
