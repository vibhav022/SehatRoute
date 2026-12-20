import { ArrowRight, Building2, MapPin } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useScrollReveal, useSvgPathAnimation } from '../../../animations';
import {
  GlassCard,
  SectionHeading,
  ShowcaseButton,
  ShowcaseSection,
} from '../../../components/showcase';
import { useLocationContext } from '../../../contexts/LocationContext';
import { useI18n } from '../../../i18n/I18nContext';
import { apiFetch } from '../../../lib/api';

interface RealFacilityItem {
  id: string;
  isDemoSynthetic: boolean;
  name: string;
  facilityType: string;
  area: string | null;
  city: string;
  distanceKm: number | null;
  emergency24x7: boolean;
  priceSummary: {
    status: 'available' | 'partial' | 'unavailable';
    minInr: number | null;
    maxInr: number | null;
  };
}

export function DiscoveryStorySection() {
  const { t } = useI18n();
  const loc = useLocationContext();
  const scopeRef = useRef<HTMLDivElement>(null);
  const routePathRef = useRef<SVGPathElement>(null);
  const markerRef = useRef<SVGCircleElement>(null);

  const [facilities, setFacilities] = useState<RealFacilityItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useScrollReveal({
    scopeRef,
    selector: '.sr-discover-card',
    y: 22,
    stagger: 0.09,
    start: 'top 82%',
  });

  useSvgPathAnimation({
    scopeRef,
    pathRef: routePathRef,
    markerRef,
  });

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      includeDemo: 'false',
      city: loc.city || 'Indore',
      limit: '3',
    });
    if (loc.lat != null && loc.lng != null) {
      params.set('lat', String(loc.lat));
      params.set('lng', String(loc.lng));
    }
    apiFetch<{ items: RealFacilityItem[] }>(`/api/facilities/search?${params.toString()}`)
      .then((res) => {
        if (active) setFacilities((res.items ?? []).filter((f) => !f.isDemoSynthetic).slice(0, 3));
      })
      .catch(() => {
        if (active) setFacilities([]);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [loc.city, loc.lat, loc.lng]);

  return (
    <ShowcaseSection>
      <div ref={scopeRef} className="grid lg:grid-cols-12 gap-10 items-center">
        {/* Left: Dark Editorial Map Composition */}
        <div className="lg:col-span-6">
          <GlassCard className="relative overflow-hidden !p-5 sm:!p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-showcase-accent">
                <MapPin className="w-4 h-4" aria-hidden="true" />
                <span>{loc.city || 'Indore'}</span>
              </div>
              <span className="rounded-full border border-showcase-border bg-showcase-bgDeep/70 px-2.5 py-0.5 text-[11px] text-showcase-textMuted">
                {t.landing.previewLabel}
              </span>
            </div>

            <div className="relative rounded-2xl border border-showcase-border bg-showcase-bgDeep/90 p-4 overflow-hidden">
              <svg viewBox="0 0 460 260" className="w-full h-56 sm:h-64" aria-hidden="true">
                {/* Grid lines */}
                {[50, 100, 150, 200].map((y) => (
                  <line key={y} x1="0" y1={y} x2="460" y2={y} stroke="rgba(190,255,205,0.07)" />
                ))}
                {[90, 180, 270, 360].map((x) => (
                  <line key={x} x1={x} y1="0" x2={x} y2="260" stroke="rgba(190,255,205,0.07)" />
                ))}
                {/* Arterial roads */}
                <path
                  d="M 20 220 Q 150 175 260 120 T 440 42"
                  fill="none"
                  stroke="rgba(190,255,205,0.16)"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                {/* Animated glowing route */}
                <path
                  ref={routePathRef}
                  d="M 65 205 C 140 165, 225 145, 285 110 C 330 85, 365 78, 395 62"
                  fill="none"
                  stroke="#D5F64A"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                {/* Static facility pins */}
                <circle cx="170" cy="158" r="6" fill="#57DB7A" opacity="0.85" />
                <circle cx="285" cy="110" r="7" fill="#D5F64A" opacity="0.9" />
                <circle cx="395" cy="62" r="6" fill="#57DB7A" opacity="0.85" />
                {/* Moving marker */}
                <circle
                  ref={markerRef}
                  cx="65"
                  cy="205"
                  r="7"
                  fill="#D5F64A"
                  stroke="#0A100D"
                  strokeWidth="2.5"
                />
              </svg>
            </div>
          </GlassCard>
        </div>

        {/* Right: Copy + Live Verified Directory Preview */}
        <div className="lg:col-span-6 space-y-6">
          <SectionHeading
            eyebrow={t.landing.nearbyEyebrow}
            title={`${t.landing.nearbyTitle} ${t.landing.nearbyTitleAccent}`}
            subtitle={t.landing.nearYouDesc}
          />

          {loaded && facilities.length === 0 ? (
            <GlassCard className="p-5 text-sm text-showcase-textSecondary">
              {t.landing.nearbyEmpty}
            </GlassCard>
          ) : (
            <div className="space-y-3">
              {facilities.map((facility) => (
                <Link
                  key={facility.id}
                  to={`/app/providers/${facility.id}`}
                  className="sr-discover-card block"
                >
                  <GlassCard interactive className="!p-4 flex items-center justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-showcase-accentSoft text-showcase-accent">
                        <Building2 className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-showcase-textPrimary truncate">
                          {facility.name}
                        </p>
                        <p className="text-xs text-showcase-textSecondary truncate">
                          {[facility.area, facility.city].filter(Boolean).join(', ')}
                          {facility.distanceKm != null
                            ? ` • ${facility.distanceKm.toFixed(1)} km`
                            : ''}
                        </p>
                      </div>
                    </div>
                    <ArrowRight
                      className="w-4 h-4 text-showcase-accent shrink-0"
                      aria-hidden="true"
                    />
                  </GlassCard>
                </Link>
              ))}
            </div>
          )}

          <div>
            <ShowcaseButton to="/app/discover" variant="primary" size="md">
              <span>{t.landing.viewAll}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </ShowcaseButton>
          </div>
        </div>
      </div>
    </ShowcaseSection>
  );
}
