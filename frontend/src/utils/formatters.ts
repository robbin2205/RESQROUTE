export function formatDuration(minutes: number): string {
  if (minutes < 1) return '< 1 min';
  const totalMins = Math.round(minutes);
  if (totalMins < 60) {
    return `${totalMins} min`;
  }
  const hours = Math.floor(totalMins / 60);
  const remainingMins = totalMins % 60;
  return `${hours}h ${remainingMins}m`;
}

export function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1)} km`;
}

export function formatEtaClock(minutes: number): string {
  const now = new Date();
  const arrival = new Date(now.getTime() + minutes * 60000);
  return arrival.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

