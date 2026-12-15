/**
 * API-independent client contract for a future same-origin Tourvisor search proxy.
 * The adapter never stores credentials and never requests the external API itself.
 */
export function isDagestanDestination(destination = {}) {
  if (destination.kind === 'dagestan' || destination.id === 'dagestan') return true;
  if (destination.country === 'RU' && destination.region != null && destination.region !== '') return String(destination.region) === '17';
  if (destination.kind === 'country') return false;
  const lat = Number(destination.lat), lon = Number(destination.lon);
  return destination.country === 'RU' && Number.isFinite(lat) && Number.isFinite(lon)
    && lat >= 40 && lat <= 44.5 && lon >= 46 && lon <= 49.5;
}

export function createTourvisorSearchAdapter({ transport = null } = {}) {
  return {
    isAvailable() { return typeof transport === 'function'; },
    async search(criteria) {
      if (isDagestanDestination(criteria?.destination)) {
        throw new Error('Dagestan uses Djami programs and direct inquiry, not Tourvisor.');
      }
      if (typeof transport !== 'function') {
        throw new Error('Tourvisor API is not configured. Use the agency page fallback.');
      }
      const payload = {
        origin: criteria?.origin || null,
        destination: criteria?.destination || null,
        dates: criteria?.dates || null,
      };
      return transport(payload);
    },
  };
}
