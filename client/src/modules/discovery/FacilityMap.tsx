import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';

export interface MapFacilityPoint {
  id: string;
  name: string;
  area?: string | null;
  city: string;
  lat: number | null;
  lng: number | null;
  emergency24x7: boolean;
  totalScore?: number;
}

interface FacilityMapProps {
  facilities: MapFacilityPoint[];
  selectedId: string | null;
  onSelectFacility: (id: string) => void;
  userLat: number | null;
  userLng: number | null;
  isApproximateLocation: boolean;
}

const INDORE_CENTER: [number, number] = [22.7196, 75.8577];

function createFacilityIcon(selected: boolean, emergency: boolean): L.DivIcon {
  const bg = selected ? '#047857' : '#0D9488';
  const ring = emergency ? 'box-shadow: 0 0 0 3px #FCA5A5;' : 'box-shadow: 0 2px 6px rgba(15,23,42,0.3);';
  const size = selected ? 20 : 14;
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2px solid #ffffff;${ring}"></div>`,
  });
}

function createUserIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    html: `<div style="width:16px;height:16px;border-radius:9999px;background:#2563EB;border:3px solid #DBEAFE;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>`,
  });
}

export function FacilityMap({
  facilities,
  selectedId,
  onSelectFacility,
  userLat,
  userLng,
  isApproximateLocation,
}: FacilityMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markerByIdRef = useRef<Map<string, L.Marker>>(new Map());

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: userLat !== null && userLng !== null ? [userLat, userLng] : INDORE_CENTER,
      zoom: 12,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      markerByIdRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = markersLayerRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    markerByIdRef.current.clear();

    const boundsPoints: [number, number][] = [];

    if (userLat !== null && userLng !== null) {
      L.marker([userLat, userLng], { icon: createUserIcon() })
        .bindPopup('<strong>Your Location</strong>')
        .addTo(layerGroup);
      boundsPoints.push([userLat, userLng]);
    }

    for (const f of facilities) {
      if (typeof f.lat !== 'number' || typeof f.lng !== 'number') continue;
      const isSelected = f.id === selectedId;
      const marker = L.marker([f.lat, f.lng], {
        icon: createFacilityIcon(isSelected, f.emergency24x7),
      });

      marker.bindPopup(
        `<div style="font-size:12px;">
          <strong>${f.name}</strong><br/>
          <span>${f.area ? `${f.area}, ` : ''}${f.city}</span>
          ${f.totalScore !== undefined ? `<br/><span style="color:#0F766E;font-weight:600;">Match: ${f.totalScore}/100</span>` : ''}
        </div>`
      );

      marker.on('click', () => {
        onSelectFacility(f.id);
      });

      marker.addTo(layerGroup);
      markerByIdRef.current.set(f.id, marker);
      boundsPoints.push([f.lat, f.lng]);
    }

    if (boundsPoints.length > 0) {
      map.fitBounds(boundsPoints, { padding: [32, 32], maxZoom: 14 });
    } else {
      map.setView(INDORE_CENTER, 12);
    }
  }, [facilities, selectedId, userLat, userLng, onSelectFacility]);

  useEffect(() => {
    if (!selectedId) return;
    const marker = markerByIdRef.current.get(selectedId);
    if (marker && mapRef.current) {
      marker.openPopup();
    }
  }, [selectedId]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
      <div ref={containerRef} className="w-full h-[340px] lg:h-[520px] z-10" />
      <div className="border-t border-slate-100 px-3 py-2 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-600 inline-block" /> Verified Facility
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-600 ring-2 ring-red-300 inline-block" /> 24×7 Emergency
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600 inline-block" /> Your Location
          </span>
        </div>
        {isApproximateLocation && (
          <span className="text-slate-500">Location is approximate (city center)</span>
        )}
      </div>
    </div>
  );
}
