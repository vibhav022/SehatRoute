import { ArrowRight, Building2, CheckCircle2, Stethoscope } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EASE_SMOOTH, gsap, prefersReducedMotion, useGSAP } from '../../../animations';
import { BrandLogo, GlassCard, ShowcaseButton, ShowcaseSection } from '../../../components/showcase';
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
}

export function GuidanceAndCareBento() {
  const { t } = useI18n();
  const loc = useLocationContext();
  const scopeRef = useRef<HTMLDivElement>(null);
  const [facilities, setFacilities] = useState<RealFacilityItem[]>([]);

  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;

      gsap.from('.sr-bento-left', {
        y: 22,
        opacity: 0,
        duration: 0.6,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: scopeRef.current,
          start: 'top 84%',
          once: true,
        },
      });

      gsap.from('.sr-guidance-check', {
        x: -10,
        opacity: 0,
        duration: 0.4,
        stagger: 0.06,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: scopeRef.current,
          start: 'top 80%',
          once: true,
        },
      });

      gsap.from('.sr-bento-right', {
        y: 22,
        opacity: 0,
        duration: 0.6,
        delay: 0.1,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: scopeRef.current,
          start: 'top 84%',
          once: true,
        },
      });

      gsap.from('.sr-care-card', {
        y: 16,
        opacity: 0,
        duration: 0.45,
        stagger: 0.08,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: scopeRef.current,
          start: 'top 78%',
          once: true,
        },
      });
    },
    { scope: scopeRef }
  );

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
      });
    return () => {
      active = false;
    };
  }, [loc.city, loc.lat, loc.lng]);

  return (
    <ShowcaseSection className="!py-20 sm:!py-28">
      <div ref={scopeRef} className="grid lg:grid-cols-12 gap-7 lg:gap-8 items-stretch">
        {/* Left Bento Card: Simulated Product Interface + Healthcare Guidance, Made Simpler. */}
        <GlassCard className="sr-bento-left lg:col-span-6 !p-7 sm:!p-8 flex flex-col justify-between">
          <div className="grid sm:grid-cols-12 gap-6 items-center h-full">
            {/* Product Interface Preview */}
            <div className="sm:col-span-6 rounded-2xl border border-showcase-borderStrong bg-showcase-bgDeep/90 p-4 space-y-3 shadow-glass">
              <div className="flex items-center justify-between">
                <BrandLogo variant="dark" size="sm" label={t.brand} />
              </div>

              <div className="flex justify-end">
                <span className="rounded-2xl rounded-tr-sm bg-showcase-accent px-3 py-1.5 text-[11px] font-semibold text-showcase-bgDeep">
                  Find cardiology care near me
                </span>
              </div>

              <div className="rounded-2xl border border-showcase-border bg-showcase-card/90 p-3 space-y-2.5">
                <p className="text-[11px] text-showcase-textSecondary">
                  Verified care options in {loc.city || 'Indore'}:
                </p>
                <div className="rounded-xl border border-showcase-border bg-showcase-bgDeep/80 p-2.5 flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-showcase-accentSoft text-showcase-accent">
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-showcase-textPrimary truncate">
                      {facilities[0]?.name ?? 'Sample Care Preview'}
                    </p>
                    <p className="text-[10px] text-showcase-textMuted truncate">
                      {t.landing.previewLabel}
                    </p>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Link
                    to="/app/discover"
                    className="inline-flex items-center gap-1 rounded-full bg-showcase-accent/15 border border-showcase-accent/35 px-3 py-1 text-[11px] font-semibold text-showcase-accent hover:bg-showcase-accent/25"
                  >
                    <span>View Details</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Right Heading + 5 Checkmarks */}
            <div className="sm:col-span-6 space-y-4">
              <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-showcase-textPrimary leading-[1.15]">
                {t.landing.aiTitle}{' '}
                <span className="block text-showcase-accent">{t.landing.aiTitleAccent}</span>
              </h2>
              <ul className="space-y-2.5">
                {t.landing.aiChecklist.map((item) => (
                  <li key={item} className="sr-guidance-check flex items-center gap-2.5 text-xs text-showcase-textPrimary">
                    <CheckCircle2 className="w-4 h-4 text-showcase-accent shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </GlassCard>

        {/* Right Bento Card: Find the Best Care Near You. */}
        <GlassCard className="sr-bento-right lg:col-span-6 !p-7 sm:!p-8 flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-showcase-textPrimary leading-[1.15]">
              {t.landing.nearbyTitle}{' '}
              <span className="block text-showcase-accent">{t.landing.nearbyTitleAccent}</span>
            </h2>
            <ShowcaseButton to="/app/discover" variant="secondary" size="sm">
              <span>{t.landing.viewAll}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </ShowcaseButton>
          </div>

          {facilities.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { title: 'Hospitals & Clinics', sub: 'Search by specialty', to: '/app/discover' },
                { title: 'Doctor Connect', sub: 'Verified practitioners', to: '/app/consults' },
                { title: 'Cost Compare', sub: 'CGHS & quote ranges', to: '/app/costs' },
              ].map((item) => (
                <Link
                  key={item.title}
                  to={item.to}
                  className="sr-care-card rounded-2xl border border-showcase-border bg-showcase-bgDeep/75 p-4 flex flex-col justify-between gap-4 hover:border-showcase-borderStrong"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-showcase-accentSoft text-showcase-accent">
                    <Stethoscope className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-showcase-textPrimary">{item.title}</p>
                    <p className="text-[11px] text-showcase-textSecondary mt-0.5">{item.sub}</p>
                  </div>
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-showcase-accent text-showcase-bgDeep self-end">
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {facilities.map((facility) => (
                <Link
                  key={facility.id}
                  to={`/app/providers/${facility.id}`}
                  className="sr-care-card rounded-2xl border border-showcase-border bg-showcase-bgDeep/75 p-4 flex flex-col justify-between gap-3 hover:border-showcase-borderStrong"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-showcase-accentSoft text-showcase-accent">
                    <Building2 className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-showcase-textPrimary line-clamp-2">
                      {facility.name}
                    </p>
                    <p className="text-[11px] text-showcase-textSecondary mt-1 truncate">
                      {[facility.area, facility.city].filter(Boolean).join(', ')}
                    </p>
                    {facility.distanceKm != null && (
                      <p className="text-[11px] text-showcase-accent mt-0.5">
                        {facility.distanceKm.toFixed(1)} km
                      </p>
                    )}
                  </div>
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-showcase-accent text-showcase-bgDeep self-end">
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </ShowcaseSection>
  );
}
