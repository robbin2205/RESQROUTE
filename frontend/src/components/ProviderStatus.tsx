import React, { useState, useEffect } from 'react';
import {
  X,
  Server,
  Radio,
  Activity,
  Database,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { trafficService } from '../services/traffic';
import { facilitiesService } from '../services/facilities';
import { TrafficStatusResponse } from '../types/navigation';
import { GpsStatus } from '../hooks/useGeolocation';

interface ProviderStatusProps {
  isOpen: boolean;
  onClose: () => void;
  gpsStatus: GpsStatus;
  gpsCoords: { latitude: number; longitude: number; label?: string };
}

export const ProviderStatus: React.FC<ProviderStatusProps> = ({
  isOpen,
  onClose,
  gpsStatus,
  gpsCoords,
}) => {
  const [trafficStatus, setTrafficStatus] = useState<TrafficStatusResponse | null>(null);
  const [facilitiesCount, setFacilitiesCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      trafficService.getStatus().then(setTrafficStatus).catch(console.warn);
      facilitiesService.getFacilities().then((r) => setFacilitiesCount(r.total)).catch(console.warn);
    }
  }, [isOpen]);

  const handleSyncOverpass = async () => {
    setIsSyncing(true);
    setSyncMessage(null);
    try {
      const res = await facilitiesService.syncFromOverpass();
      setSyncMessage(res.message);
      const updated = await facilitiesService.getFacilities();
      setFacilitiesCount(updated.total);
    } catch (e) {
      setSyncMessage('Overpass sync request timed out or network blocked. Local facilities preserved.');
    } finally {
      setIsSyncing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-navy-900 border border-charcoal-700 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-charcoal-800 flex items-center justify-between bg-navy-950">
          <div className="flex items-center space-x-2">
            <Server className="w-5 h-5 text-blue-400" />
            <h3 className="font-extrabold text-white text-base">System Telemetry & Providers</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-charcoal-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 overflow-y-auto text-left text-xs text-slate-300">
          {/* 1. GPS Status */}
          <div className="bg-charcoal-900 p-3.5 rounded-xl border border-charcoal-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white flex items-center space-x-2">
                <Radio className="w-4 h-4 text-emerald-400" />
                <span>Driver Geolocation (GPS)</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                  gpsStatus === 'connected'
                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/40'
                    : gpsStatus === 'demo'
                    ? 'bg-amber-950 text-amber-300 border border-amber-500/40'
                    : 'bg-rose-950 text-rose-300 border border-rose-500/40'
                }`}
              >
                {gpsStatus}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Active Coordinates: {gpsCoords.latitude.toFixed(4)}° N, {gpsCoords.longitude.toFixed(4)}° E
            </p>
            <p className="text-[10px] text-slate-500">Label: {gpsCoords.label || 'Default Location'}</p>
          </div>

          {/* 2. Routing Engine Status */}
          <div className="bg-charcoal-900 p-3.5 rounded-xl border border-charcoal-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>OSRM Routing Engine</span>
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-950 text-emerald-400 border border-emerald-500/40">
                Active Baseline
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Provider: Open Source Routing Machine (OSRM) driving profile via OpenStreetMap road graph.
            </p>
          </div>

          {/* 3. Traffic Provider Status */}
          <div className="bg-charcoal-900 p-3.5 rounded-xl border border-charcoal-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white flex items-center space-x-2">
                <Activity className="w-4 h-4 text-blue-400" />
                <span>TomTom Traffic API Feed</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                  trafficStatus?.providers.tomtom.configured
                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/40'
                    : 'bg-charcoal-800 text-slate-400 border border-charcoal-700'
                }`}
              >
                {trafficStatus?.providers.tomtom.configured ? 'Active' : 'Not Configured (Demo Safe)'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Status:{' '}
              {trafficStatus?.providers.tomtom.configured
                ? 'Connected and feeding live flow speeds.'
                : 'API key not configured in .env. ResQRoute automatically runs in verified baseline road graph mode.'}
            </p>
            <div className="p-2 bg-navy-950 rounded border border-charcoal-800 text-[10px] text-slate-400 font-mono">
              TOMTOM_API_KEY=YOUR_KEY_IN_.ENV
            </div>
          </div>

          {/* 4. Emergency Facility Repository */}
          <div className="bg-charcoal-900 p-3.5 rounded-xl border border-charcoal-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white flex items-center space-x-2">
                <Database className="w-4 h-4 text-amber-400" />
                <span>Facility Directory (Bengaluru)</span>
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-950 text-blue-400 border border-blue-500/40">
                {facilitiesCount} Facilities Loaded
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Curated repository of hospitals, fire stations, and ambulance staging depots across Bengaluru.
            </p>
            <button
              onClick={handleSyncOverpass}
              disabled={isSyncing}
              className="px-3 py-1.5 bg-charcoal-800 hover:bg-charcoal-700 text-slate-200 rounded text-xs flex items-center space-x-1.5 border border-charcoal-700 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-blue-400' : ''}`} />
              <span>{isSyncing ? 'Querying Overpass...' : 'Query Live Overpass API'}</span>
            </button>
            {syncMessage && (
              <p className="text-[10px] text-emerald-400 bg-emerald-950/40 p-1.5 rounded border border-emerald-500/20">
                {syncMessage}
              </p>
            )}
          </div>

          {/* Academic Prototype Notice */}
          <div className="bg-amber-950/30 border border-amber-600/30 rounded-xl p-3 text-[11px] text-amber-300 space-y-1">
            <p className="font-bold flex items-center space-x-1">
              <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
              <span>Academic Prototype Notice</span>
            </p>
            <p className="text-amber-200/80 leading-relaxed">
              ResQRoute is an academic prototype developed for research demonstration. Route
              recommendations are based on available mapping and road data and are not guaranteed to be
              suitable for emergency vehicles. Always follow official protocols.
            </p>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3 bg-navy-950 border-t border-charcoal-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition-colors"
          >
            Close Diagnostics
          </button>
        </div>
      </div>
    </div>
  );
};

