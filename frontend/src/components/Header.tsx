import React from 'react';
import { Siren, Flame, Radio, Activity, ShieldAlert, Cpu, Sun, Moon } from 'lucide-react';
import { VehicleMode } from '../types/route';
import { GpsStatus } from '../hooks/useGeolocation';

interface HeaderProps {
  vehicleMode: VehicleMode;
  gpsStatus: GpsStatus;
  trafficAvailable: boolean;
  activeProviderName: string;
  onOpenStatusModal: () => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  vehicleMode,
  gpsStatus,
  trafficAvailable,
  activeProviderName,
  onOpenStatusModal,
  isDarkMode,
  onToggleTheme,
}) => {
  const isAmbulance = vehicleMode === 'ambulance';

  return (
    <header className="h-14 bg-navy-900 border-b border-charcoal-800 px-4 flex items-center justify-between select-none z-20 shrink-0">
      {/* Brand logo & Tagline */}
      <div className="flex items-center space-x-3">
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center font-black shadow-lg transition-colors ${
            isAmbulance ? 'bg-emergency-red text-white' : 'bg-emergency-blue text-white'
          }`}
        >
          {isAmbulance ? <Siren className="w-5 h-5 animate-pulse" /> : <Flame className="w-5 h-5 animate-pulse" />}
        </div>
        <div>
          <div className="flex items-center space-x-2">
            <span className="font-extrabold text-base tracking-wider text-white">RESQROUTE</span>
            <span
              className={`text-[10px] uppercase font-bold tracking-widest px-1.5 py-0.5 rounded border ${
                isAmbulance
                  ? 'border-red-500/40 text-red-400 bg-red-950/40'
                  : 'border-blue-500/40 text-blue-400 bg-blue-950/40'
              }`}
            >
              {isAmbulance ? 'Ambulance' : 'Fire Service'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium">Every Second Matters • Bengaluru</p>
        </div>
      </div>

      {/* Telemetry Status Bar */}
      <div className="flex items-center space-x-3 text-xs">
        {/* GPS Indicator */}
        <div
          className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full border ${
            gpsStatus === 'connected'
              ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-400'
              : gpsStatus === 'demo'
              ? 'border-amber-500/40 bg-amber-950/30 text-amber-300'
              : 'border-rose-500/40 bg-rose-950/30 text-rose-300'
          }`}
          title={
            gpsStatus === 'connected'
              ? 'Live Device GPS Active'
              : gpsStatus === 'demo'
              ? 'Bengaluru Demonstration Mode Active'
              : 'GPS Signal Offline'
          }
        >
          <Radio className={`w-3.5 h-3.5 ${gpsStatus === 'connected' ? 'animate-pulse' : ''}`} />
          <span className="font-semibold hidden sm:inline">
            {gpsStatus === 'connected' ? 'GPS: Live' : gpsStatus === 'demo' ? 'GPS: Demo Mode' : 'GPS: Offline'}
          </span>
        </div>

        {/* Traffic Indicator */}
        <div
          className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full border ${
            trafficAvailable
              ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-400'
              : 'border-slate-700 bg-charcoal-900 text-slate-400'
          }`}
          title={
            trafficAvailable
              ? 'Real-Time Traffic Speeds Active'
              : 'Baseline Road Network Speeds (Live Traffic Key Not Configured)'
          }
        >
          <Activity className="w-3.5 h-3.5" />
          <span className="font-semibold hidden sm:inline">
            {trafficAvailable ? 'Traffic: Live' : 'Traffic: Baseline OSRM'}
          </span>
        </div>

        {/* Theme Switch (Dark / Light Mode) */}
        <button
          type="button"
          onClick={onToggleTheme}
          role="switch"
          aria-checked={!isDarkMode}
          aria-label={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-slate-200 transition-colors border border-charcoal-700"
          title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {isDarkMode ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-medium hidden md:inline">Light</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-blue-400" />
              <span className="font-medium hidden md:inline">Dark</span>
            </>
          )}
        </button>

        {/* Provider Status Button */}
        <button
          onClick={onOpenStatusModal}
          className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-charcoal-800 hover:bg-charcoal-700 text-slate-300 transition-colors border border-charcoal-700"
          title="Open API & Provider Diagnostics"
        >
          <Cpu className="w-3.5 h-3.5 text-blue-400" />
          <span className="font-medium hidden md:inline">Diagnostics</span>
        </button>

        {/* Academic Prototype Notice */}
        <div
          className="hidden lg:flex items-center space-x-1 text-slate-500 hover:text-slate-400 cursor-pointer"
          onClick={onOpenStatusModal}
          title="Academic Prototype Disclaimer"
        >
          <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
          <span className="text-[10px] uppercase font-bold tracking-wider text-amber-500/90">Prototype</span>
        </div>
      </div>
    </header>
  );
};

