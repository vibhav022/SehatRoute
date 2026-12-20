import React, { createContext, useContext, useState } from 'react';

export type LocationMode = 'gps' | 'manual' | 'skipped';
export type LocationStatus = 'idle' | 'detecting' | 'granted' | 'denied' | 'manual' | 'skipped';

export interface ManualLocationInput {
  city: string;
  area?: string;
  pincode?: string;
}

export interface LocationState {
  status: LocationStatus;
  mode: LocationMode;
  lat: number | null;
  lng: number | null;
  city: string;
  area?: string;
  pincode?: string;
  label: string;
}

interface LocationContextValue extends LocationState {
  isDetecting: boolean;
  gpsError: string | null;
  requestBrowserLocation: () => void;
  setManualLocation: (input: ManualLocationInput) => void;
  skipLocation: () => void;
}

const SESSION_KEY = 'sehatroute_manual_location';

function getInitialLocation(): LocationState {
  try {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<LocationState>;
      if (parsed.city) {
        const areaPart = parsed.area ? `${parsed.area}, ` : '';
        return {
          status: 'manual',
          mode: 'manual',
          lat: null,
          lng: null,
          city: parsed.city,
          area: parsed.area,
          pincode: parsed.pincode,
          label: `${areaPart}${parsed.city}`,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    status: 'idle',
    mode: 'skipped',
    lat: null,
    lng: null,
    city: 'Indore',
    area: undefined,
    pincode: undefined,
    label: 'Not Set (Default: Indore)',
  };
}

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LocationState>(getInitialLocation);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const requestBrowserLocation = () => {
    if (!('geolocation' in navigator)) {
      setGpsError('Geolocation is not supported in this browser. Enter city or PIN manually.');
      setState((prev) => ({ ...prev, status: 'denied' }));
      return;
    }

    setGpsError(null);
    setState((prev) => ({ ...prev, status: 'detecting' }));

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setState({
          status: 'granted',
          mode: 'gps',
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          city: 'GPS Active',
          area: `${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)}`,
          pincode: undefined,
          label: `GPS (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`,
        });
      },
      (err) => {
        setGpsError(err.message || 'Location permission denied. Use manual city/PIN fallback.');
        setState((prev) => ({ ...prev, status: 'denied' }));
      },
      { timeout: 8000 }
    );
  };

  const setManualLocation = (input: ManualLocationInput) => {
    setGpsError(null);
    const city = input.city.trim() || 'Indore';
    const area = input.area?.trim() || undefined;
    const pincode = input.pincode?.trim() || undefined;
    const label = [area, city, pincode].filter(Boolean).join(', ');

    const next: LocationState = {
      status: 'manual',
      mode: 'manual',
      lat: null,
      lng: null,
      city,
      area,
      pincode,
      label,
    };
    setState(next);
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ city, area, pincode }));
    } catch {
      // ignore
    }

    // Attempt real geocoding via Nominatim proxy endpoint; never invent coordinates on failure
    const params = new URLSearchParams({ city });
    if (area) params.set('area', area);
    if (pincode) params.set('pincode', pincode);
    fetch(`/api/facilities/geocode?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((geo: { ok?: boolean; lat?: number; lng?: number } | null) => {
        if (geo?.ok && typeof geo.lat === 'number' && typeof geo.lng === 'number') {
          setState((prev) =>
            prev.mode === 'manual' && prev.city === city
              ? { ...prev, lat: geo.lat!, lng: geo.lng! }
              : prev
          );
        }
      })
      .catch(() => undefined);
  };

  const skipLocation = () => {
    setGpsError(null);
    setState({
      status: 'skipped',
      mode: 'skipped',
      lat: null,
      lng: null,
      city: '',
      area: undefined,
      pincode: undefined,
      label: 'Not Set',
    });
  };

  return (
    <LocationContext.Provider
      value={{
        ...state,
        isDetecting: state.status === 'detecting',
        gpsError,
        requestBrowserLocation,
        setManualLocation,
        skipLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext(): LocationContextValue {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useLocationContext must be used within LocationProvider');
  }
  return ctx;
}
