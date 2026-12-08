import L from 'leaflet';

export const BENGALURU_CENTER: [number, number] = [12.9716, 77.5946];

export const DEMO_PRESET_LOCATIONS = [
  { name: 'Kempegowda Bus Station (Majestic)', latitude: 12.9772, longitude: 77.5724 },
  { name: 'Indiranagar (100 Feet Rd)', latitude: 12.9784, longitude: 77.6408 },
  { name: 'Koramangala (Sony World)', latitude: 12.9345, longitude: 77.6265 },
  { name: 'Malleswaram (8th Cross)', latitude: 12.9982, longitude: 77.5704 },
  { name: 'Hebbal Flyover (North Ring)', latitude: 13.0358, longitude: 77.5970 },
  { name: 'Electronic City Phase 1', latitude: 12.8452, longitude: 77.6602 },
  { name: 'Whitefield (ITPB)', latitude: 12.9860, longitude: 77.7310 },
];

export const FIRE_STATION_DEPOTS = [
  { name: 'High Grounds Fire Station (Central CBD)', latitude: 12.9877, longitude: 77.5878 },
  { name: 'South Fire Station (Jayanagar 4th Block)', latitude: 12.9348, longitude: 77.5839 },
  { name: 'Mayo Hall Fire Station (Residency Road)', latitude: 12.9739, longitude: 77.6083 },
  { name: 'Hebbal Fire Station (North Ring Road)', latitude: 13.0381, longitude: 77.5912 },
  { name: 'Peenya Fire Station (Industrial Area)', latitude: 13.0298, longitude: 77.5192 },
  { name: 'Electronic City Fire Station (Phase 1)', latitude: 12.8465, longitude: 77.6631 },
  { name: 'Whitefield Fire Station (ITPB Corridor)', latitude: 12.9774, longitude: 77.7281 },
];

/**
 * Creates custom crisp SVG DivIcons for Leaflet, guaranteeing no broken external image paths.
 */
export function createDriverIcon(mode: 'ambulance' | 'fire_service' = 'ambulance'): L.DivIcon {
  const isAmbulance = mode === 'ambulance';
  const pulseColor = isAmbulance ? 'rgba(239, 68, 68, 0.4)' : 'rgba(59, 130, 246, 0.4)';
  const coreColor = isAmbulance ? '#EF4444' : '#2563EB';

  const html = `
    <div style="position: relative; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center;">
      <div style="position: absolute; width: 36px; height: 36px; border-radius: 50%; background: ${pulseColor}; animation: ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
      <div style="width: 22px; height: 22px; border-radius: 50%; background: ${coreColor}; border: 3px solid #FFFFFF; box-shadow: 0 0 12px rgba(0,0,0,0.7); display: flex; align-items: center; justify-content: center;">
        <span style="font-size: 11px;">${isAmbulance ? '🚑' : '🚒'}</span>
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-driver-icon',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });
}

export function createDestinationIcon(mode: 'ambulance' | 'fire_service' = 'ambulance'): L.DivIcon {
  const isFire = mode === 'fire_service';
  const pinColor = isFire ? '#F59E0B' : '#DC2626';
  const iconEmoji = isFire ? '🔥' : '🏥';

  const html = `
    <div style="position: relative; width: 36px; height: 46px; display: flex; flex-direction: column; align-items: center; filter: drop-shadow(0px 4px 8px rgba(0,0,0,0.8));">
      <div style="background: ${pinColor}; border: 2.5px solid #FFFFFF; border-radius: 50%; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.6);">
        <span style="font-size: 13px;">${iconEmoji}</span>
      </div>
      <div style="width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent; border-top: 8px solid ${pinColor}; margin-top: -2px;"></div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-dest-icon',
    iconSize: [36, 46],
    iconAnchor: [18, 44],
    popupAnchor: [0, -42],
  });
}

export function createPatientIcon(): L.DivIcon {
  const html = `
    <div style="position: relative; width: 38px; height: 48px; display: flex; flex-direction: column; align-items: center; filter: drop-shadow(0px 4px 8px rgba(0,0,0,0.85));">
      <div style="background: #0EA5E9; border: 2.5px solid #FFFFFF; border-radius: 50%; width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 12px rgba(14, 165, 233, 0.7);">
        <span style="font-size: 15px;">🆘</span>
      </div>
      <div style="width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent; border-top: 8px solid #0EA5E9; margin-top: -2px;"></div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-patient-icon',
    iconSize: [38, 48],
    iconAnchor: [19, 46],
    popupAnchor: [0, -44],
  });
}

export function createFacilityIcon(type: 'hospital' | 'fire_station' | 'ambulance_station' | 'veterinary_hospital'): L.DivIcon {
  let bgColor = '#EF4444';
  let svgContent = '';

  if (type === 'hospital') {
    bgColor = '#DC2626';
    svgContent = `<path d="M9 4h6v6h6v6h-6v6H9v-6H3v-6h6V4z" fill="#FFFFFF"/>`;
  } else if (type === 'fire_station') {
    bgColor = '#2563EB';
    svgContent = `<path d="M12 2c0 4-5 6-5 11a5 5 0 0 0 10 0c0-5-5-7-5-11z" fill="#FFFFFF"/>`;
  } else if (type === 'veterinary_hospital') {
    bgColor = '#9333EA';
    svgContent = `<circle cx="8" cy="8" r="2" fill="#FFFFFF"/><circle cx="16" cy="8" r="2" fill="#FFFFFF"/><circle cx="6" cy="13" r="1.8" fill="#FFFFFF"/><circle cx="18" cy="13" r="1.8" fill="#FFFFFF"/><path d="M12 11c-2.5 0-4.5 2-4.5 4.5 0 1.8 1.3 3 3 3 .8 0 1.2-.3 1.5-.3s.7.3 1.5.3c1.7 0 3-1.2 3-3 0-2.5-2-4.5-4.5-4.5z" fill="#FFFFFF"/>`;
  } else {
    bgColor = '#D97706';
    svgContent = `<path d="M12 4v16m-8-8h16m-5.6-5.6l-8.8 8.8m0-8.8l8.8 8.8" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>`;
  }

  const html = `
    <div style="background-color: ${bgColor}; width: 28px; height: 28px; border-radius: 8px; border: 2px solid #FFFFFF; box-shadow: 0 4px 10px rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; cursor: pointer; transition: transform 0.15s ease;">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        ${svgContent}
      </svg>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-facility-icon',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
  });
}

export function createHotspotIcon(level: 'normal' | 'moderate' | 'heavy', speed: number): L.DivIcon {
  const dotColor = level === 'heavy' ? '#EF4444' : level === 'moderate' ? '#F59E0B' : '#10B981';
  const borderColor = level === 'heavy' ? 'rgba(239, 68, 68, 0.6)' : level === 'moderate' ? 'rgba(245, 158, 11, 0.6)' : 'rgba(16, 185, 129, 0.6)';

  const html = `
    <div style="background: rgba(11, 17, 32, 0.9); border: 1.5px solid ${borderColor}; border-radius: 6px; padding: 2px 5px; display: flex; align-items: center; gap: 4px; box-shadow: 0 2px 6px rgba(0,0,0,0.7); cursor: pointer;">
      <span style="width: 6px; height: 6px; border-radius: 50%; background-color: ${dotColor}; animation: pulse 2s infinite;"></span>
      <span style="font-size: 10px; font-weight: 800; color: #FFFFFF; font-family: monospace;">${Math.round(speed)} km/h</span>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-hotspot-icon',
    iconSize: [60, 20],
    iconAnchor: [30, 10],
  });
}

export function createIncidentIcon(isClosure: boolean): L.DivIcon {
  const bg = isClosure ? '#991B1B' : '#92400E';
  const border = isClosure ? '#EF4444' : '#F59E0B';
  const emoji = isClosure ? '⛔' : '⚠️';
  const html = `
    <div style="background: ${bg}; border: 2px solid ${border}; border-radius: 50%; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.8); cursor: pointer;">
      <span style="font-size: 12px; line-height: 1;">${emoji}</span>
    </div>
  `;
  return L.divIcon({
    html,
    className: 'custom-incident-icon',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

export function createDemoBlockIcon(): L.DivIcon {
  const html = `
    <div style="background: rgba(153, 27, 27, 0.96); border: 2px solid #F87171; border-radius: 8px; padding: 2px 6px; display: flex; align-items: center; gap: 3px; box-shadow: 0 4px 12px rgba(239, 68, 68, 0.7);">
      <span style="font-size: 12px;">⛔</span>
      <span style="font-size: 9px; font-weight: 800; color: #FEE2E2; text-transform: uppercase;">Closed</span>
    </div>
  `;
  return L.divIcon({
    html,
    className: 'custom-demo-block-icon',
    iconSize: [68, 22],
    iconAnchor: [34, 11],
  });
}
