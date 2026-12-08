import React from 'react';
import { Clock, Navigation2, CheckCircle2, AlertTriangle, ShieldCheck, Gauge, Ban } from 'lucide-react';
import { RouteAlternative } from '../types/route';
import { formatDuration, formatDistance } from '../utils/formatters';

interface RouteCardProps {
  route: RouteAlternative;
  isSelected: boolean;
  onSelect: () => void;
  onStartNavigation: () => void;
}

export const RouteCard: React.FC<RouteCardProps> = ({
  route,
  isSelected,
  onSelect,
  onStartNavigation,
}) => {
  const isTrafficAdjusted = route.duration_type === 'traffic_adjusted';
  const analytics = route.corridor_analytics;
  const isClosed = Boolean(analytics?.is_blocked_by_closure);

  return (
    <div
      onClick={onSelect}
      className={`p-3.5 rounded-xl border transition-all cursor-pointer relative ${
        isClosed
          ? 'bg-rose-950/30 border-rose-500/70 opacity-85'
          : isSelected
          ? 'bg-charcoal-800/90 border-emerald-500 shadow-lg shadow-emerald-950/30 ring-1 ring-emerald-500/50'
          : 'bg-charcoal-900/80 border-charcoal-800 hover:border-charcoal-700 hover:bg-charcoal-800/50'
      }`}
    >
      {/* Header with Route Number and Badges */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center space-x-2">
          <div
            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
              isClosed
                ? 'bg-rose-600 text-white'
                : isSelected
                ? 'bg-emerald-500 text-slate-950 font-black'
                : 'bg-charcoal-700 text-slate-300'
            }`}
          >
            {route.route_index + 1}
          </div>
          <span className="text-xs font-bold text-white truncate max-w-[165px]">{route.summary}</span>
        </div>

        {isClosed ? (
          <span className="flex items-center space-x-1 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/50">
            <Ban className="w-3 h-3 text-rose-400" />
            <span>Road Closed</span>
          </span>
        ) : route.is_recommended ? (
          <span className="flex items-center space-x-1 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            <span>Recommended</span>
          </span>
        ) : null}
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 gap-2 my-2 text-left">
        {/* Estimated Duration */}
        <div className="bg-navy-950/60 p-2 rounded-lg border border-charcoal-800/80">
          <div className="flex items-center space-x-1 text-[10px] text-slate-400">
            <Clock className="w-3 h-3 text-emerald-400" />
            <span>Estimated Time</span>
          </div>
          <p className="text-base font-extrabold text-white mt-0.5">
            {formatDuration(route.duration_minutes)}
          </p>
          <span
            className={`text-[9px] font-semibold uppercase tracking-wider block ${
              isTrafficAdjusted ? 'text-emerald-400' : 'text-slate-500'
            }`}
          >
            {isTrafficAdjusted ? '• Live Traffic ETA' : '• Baseline OSRM'}
          </span>
        </div>

        {/* Distance */}
        <div className="bg-navy-950/60 p-2 rounded-lg border border-charcoal-800/80">
          <div className="flex items-center space-x-1 text-[10px] text-slate-400">
            <Navigation2 className="w-3 h-3 text-blue-400" />
            <span>Total Distance</span>
          </div>
          <p className="text-base font-extrabold text-white mt-0.5">
            {formatDistance(route.distance_km)}
          </p>
          <span className="text-[9px] text-slate-500 font-semibold uppercase tracking-wider block">
            Road Network Graph
          </span>
        </div>
      </div>

      {/* Real Telemetry & Maneuverability Strip */}
      {analytics && (
        <div className="bg-navy-950/75 border border-charcoal-800 rounded-lg p-2 my-2 space-y-1 text-[10px]">
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-semibold">
              {analytics.live_traffic_delay_minutes > 0
                ? `Live Delay: +${analytics.live_traffic_delay_minutes}m (Free-flow: ${analytics.no_traffic_duration_minutes}m)`
                : `Free-Flow Speed (${analytics.no_traffic_duration_minutes}m)`}
            </span>
            <span className="flex items-center space-x-1 font-semibold text-blue-300">
              <Gauge className="w-3 h-3 text-blue-400" />
              <span>{analytics.maneuverability_score}/100</span>
            </span>
          </div>
        </div>
      )}

      {/* Recommendation reason if available */}
      {route.recommendation_reason && (
        <p className="text-[11px] text-slate-400 my-1.5 flex items-start space-x-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
          <span>{route.recommendation_reason}</span>
        </p>
      )}

      {/* Warning Notice if any */}
      {route.warnings.length > 0 && (
        <div className="text-[10px] text-amber-400/90 bg-amber-950/20 px-2 py-1 rounded border border-amber-900/40 my-1 flex items-start space-x-1">
          <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
          <span className="truncate">{route.warnings[0]}</span>
        </div>
      )}

      {/* Action button when selected */}
      {isSelected && !isClosed && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onStartNavigation();
          }}
          className="w-full mt-2.5 py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-md shadow-emerald-950/40"
        >
          <Navigation2 className="w-4 h-4 fill-slate-950" />
          <span>START EMERGENCY NAVIGATION</span>
        </button>
      )}
    </div>
  );
};
