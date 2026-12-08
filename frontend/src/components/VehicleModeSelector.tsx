import React from 'react';
import { Siren, Flame } from 'lucide-react';
import { VehicleMode } from '../types/route';

interface VehicleModeSelectorProps {
  currentMode: VehicleMode;
  onModeChange: (mode: VehicleMode) => void;
  disabled?: boolean;
}

export const VehicleModeSelector: React.FC<VehicleModeSelectorProps> = ({
  currentMode,
  onModeChange,
  disabled = false,
}) => {
  return (
    <div className="bg-charcoal-900 p-1.5 rounded-xl border border-charcoal-800 flex space-x-1.5">
      {/* Ambulance Mode Option */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => onModeChange('ambulance')}
        className={`flex-1 py-2 px-3 rounded-lg flex items-center justify-center space-x-2 text-xs font-bold transition-all ${
          currentMode === 'ambulance'
            ? 'bg-emergency-red text-white shadow-lg shadow-red-950/50 border border-red-500/60'
            : 'text-slate-400 hover:text-white hover:bg-charcoal-800'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <Siren className={`w-4 h-4 ${currentMode === 'ambulance' ? 'animate-bounce' : ''}`} />
        <span>Ambulance Mode</span>
      </button>

      {/* Fire Service Mode Option */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => onModeChange('fire_service')}
        className={`flex-1 py-2 px-3 rounded-lg flex items-center justify-center space-x-2 text-xs font-bold transition-all ${
          currentMode === 'fire_service'
            ? 'bg-emergency-blue text-white shadow-lg shadow-blue-950/50 border border-blue-500/60'
            : 'text-slate-400 hover:text-white hover:bg-charcoal-800'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <Flame className={`w-4 h-4 ${currentMode === 'fire_service' ? 'animate-pulse' : ''}`} />
        <span>Fire Service</span>
      </button>
    </div>
  );
};

