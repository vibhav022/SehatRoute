export interface GeocodeResult {
  ok: boolean;
  lat: number | null;
  lng: number | null;
  displayName: string | null;
  cached: boolean;
  source: 'nominatim' | 'cache' | 'unavailable';
}

interface CacheEntry {
  lat: number;
  lng: number;
  displayName: string;
  expiresAt: number;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const geocodeCache = new Map<string, CacheEntry>();

export function buildGeocodeQueryKey(city: string, area?: string, pincode?: string): string {
  return [area?.trim(), city.trim(), pincode?.trim(), 'India']
    .filter(Boolean)
    .join(', ')
    .toLowerCase();
}

export function clearGeocodeCacheForTest(): void {
  geocodeCache.clear();
}

/**
 * Geocodes a manual city/area/PIN query using OpenStreetMap Nominatim with in-memory caching.
 * Never fabricates coordinates on failure or offline state.
 */
export async function geocodeLocation(
  city: string,
  area?: string,
  pincode?: string,
  fetchImpl: typeof fetch = fetch
): Promise<GeocodeResult> {
  const query = [area?.trim(), city.trim(), pincode?.trim(), 'India'].filter(Boolean).join(', ');
  if (!query || query === 'India') {
    return { ok: false, lat: null, lng: null, displayName: null, cached: false, source: 'unavailable' };
  }

  const cacheKey = buildGeocodeQueryKey(city, area, pincode);
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      ok: true,
      lat: cached.lat,
      lng: cached.lng,
      displayName: cached.displayName,
      cached: true,
      source: 'cache',
    };
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetchImpl(url, {
      headers: {
        'User-Agent': 'SehatRoute/1.0 (https://github.com/vibhav022/SehatRoute)',
        Accept: 'application/json',
      },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!res.ok) {
      return { ok: false, lat: null, lng: null, displayName: null, cached: false, source: 'unavailable' };
    }

    const data = (await res.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
    const first = data[0];
    const lat = first?.lat ? Number(first.lat) : NaN;
    const lng = first?.lon ? Number(first.lon) : NaN;

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return { ok: false, lat: null, lng: null, displayName: null, cached: false, source: 'unavailable' };
    }

    const displayName = first.display_name ?? query;
    geocodeCache.set(cacheKey, {
      lat,
      lng,
      displayName,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return {
      ok: true,
      lat,
      lng,
      displayName,
      cached: false,
      source: 'nominatim',
    };
  } catch {
    return { ok: false, lat: null, lng: null, displayName: null, cached: false, source: 'unavailable' };
  }
}

export interface ReverseGeocodeResult {
  ok: boolean;
  city: string | null;
  area: string | null;
  pincode: string | null;
  displayName: string | null;
  source: 'nominatim' | 'cache' | 'unavailable';
}

const reverseCache = new Map<string, ReverseGeocodeResult & { expiresAt: number }>();

export async function reverseGeocodeLocation(
  lat: number,
  lng: number,
  fetchImpl: typeof fetch = fetch
): Promise<ReverseGeocodeResult> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { ok: false, city: null, area: null, pincode: null, displayName: null, source: 'unavailable' };
  }

  const cacheKey = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = reverseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      ok: cached.ok,
      city: cached.city,
      area: cached.area,
      pincode: cached.pincode,
      displayName: cached.displayName,
      source: 'cache',
    };
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetchImpl(url, {
      headers: {
        'User-Agent': 'SehatRoute/1.0 (https://github.com/vibhav022/SehatRoute)',
        Accept: 'application/json',
      },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!res.ok) {
      return { ok: false, city: null, area: null, pincode: null, displayName: null, source: 'unavailable' };
    }

    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        city?: string;
        town?: string;
        village?: string;
        state_district?: string;
        suburb?: string;
        neighbourhood?: string;
        road?: string;
        postcode?: string;
      };
    };

    const addr = data.address ?? {};
    const city = addr.city || addr.town || addr.village || addr.state_district || null;
    const area = addr.suburb || addr.neighbourhood || addr.road || null;
    const pincode = addr.postcode || null;

    const result: ReverseGeocodeResult = {
      ok: Boolean(city || area),
      city,
      area,
      pincode,
      displayName: data.display_name ?? null,
      source: 'nominatim',
    };
    reverseCache.set(cacheKey, { ...result, expiresAt: Date.now() + CACHE_TTL_MS });
    return result;
  } catch {
    return { ok: false, city: null, area: null, pincode: null, displayName: null, source: 'unavailable' };
  }
}
