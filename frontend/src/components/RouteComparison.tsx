import React from 'react';
import { RouteAlternative } from '../types/route';
import { formatDuration, formatDistance } from '../utils/formatters';
import { GitCompare, Clock, Navigation, CheckCircle } from 'lucide-react';

interface RouteComparisonProps {
  routes: RouteAlternative[];
  selectedIndex: number;
  onSelectRoute: (index: number) => void;
}

export const RouteComparison: React.FC<RouteComparisonProps> = ({
  routes,
  selectedIndex,
  onSelectRoute,
}) => {
  if (routes.length <= 1) return null;

  return (
    <div className="bg-charcoal-900 border border-charcoal-800 rounded-xl p-3 my-2 text-left">
      <div className="flex items-center space-x-2 mb-2 pb-2 border-b border-charcoal-800">
        <GitCompare className="w-4 h-4 text-emerald-400" />
        <h4 className="text-xs font-bold text-white uppercase tracking-wider">Route Comparison</h4>
        <span className="text-[10px] text-slate-400 font-normal ml-auto">
          {routes.length} options evaluated
        </span>
      </div>

      <div className="space-y-1.5">
        {routes.map((r, i) => {
          const isSelected = selectedIndex === i;
          return (
            <div
              key={r.route_index}
              onClick={() => onSelectRoute(i)}
              className={`p-2 rounded-lg flex items-center justify-between text-xs cursor-pointer transition-all ${
                isSelected
                  ? 'bg-emerald-950/40 border border-emerald-500/50 text-white'
                  : 'bg-charcoal-800/60 border border-charcoal-800 text-slate-300 hover:bg-charcoal-700/60'
              }`}
            >
              <div className="flex items-center space-x-2">
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] ${
                    isSelected ? 'bg-emerald-500 text-slate-950' : 'bg-charcoal-700 text-slate-300'
                  }`}
                >
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold truncate max-w-[140px] text-white">{r.summary}</p>
                  <p className="text-[10px] text-slate-400">
                    {r.duration_type === 'traffic_adjusted' ? 'Traffic-adjusted' : 'Baseline speed model'}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <div className="flex items-center space-x-2">
                  <span className="flex items-center space-x-1 font-bold text-emerald-400">
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span>{formatDuration(r.duration_minutes)}</span>
                  </span>
                  <span className="flex items-center space-x-1 text-slate-300">
                    <Navigation className="w-3 h-3 text-slate-500" />
                    <span>{formatDistance(r.distance_km)}</span>
                  </span>
                </div>
                {r.is_recommended && (
                  <span className="text-[9px] text-emerald-400 font-bold uppercase tracking-wider">
                    Recommended Choice
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-[10px] text-slate-500 mt-2 italic">
        * Emergency routing prioritizes reliable free-flowing arterial roads over narrow shortcuts.
      </p>
    </div>
  );
};

