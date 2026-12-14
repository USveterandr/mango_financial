// Live exchange rates (per 1 USD) from open.er-api.com, a free source that
// needs no key and updates daily. Cached for 12 hours on the device; returns
// the last cached rates, or null, when offline.
const CACHE_KEY = 'mango.fxRates';
const TTL_MS = 12 * 60 * 60 * 1000;

export interface FxRates {
  rates: Record<string, number>;
  fetchedAt: number;
  source: string;
}

function readCache(): FxRates | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as FxRates) : null;
  } catch {
    return null;
  }
}

let inflight: Promise<FxRates | null> | null = null;

export async function getUsdRates(force = false): Promise<FxRates | null> {
  const cached = readCache();
  if (!force && cached && Date.now() - cached.fetchedAt < TTL_MS) return cached;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/USD');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = await res.json();
      if (body?.result !== 'success' || typeof body.rates !== 'object') throw new Error('bad response');
      const fresh: FxRates = { rates: body.rates, fetchedAt: Date.now(), source: 'open.er-api.com' };
      try {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(fresh));
      } catch {
        /* storage unavailable */
      }
      return fresh;
    } catch (e) {
      console.warn('Exchange rates unavailable, using cached rates', e);
      return cached;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}
