import { ArrowRight, Building2, CheckCircle2, Stethoscope } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EASE_SMOOTH, gsap, prefersReducedMotion, useGSAP } from '../../../animations';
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
  const scopeRef = useRef<HTMLElement>(null);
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
    <section ref={scopeRef} className="bg-[#F6F5F0] text-[#08241A] py-20 sm:py-24">
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8 space-y-10">
        {/* Featured Dark Emerald Family Banner (matches reference center card) */}
        <div className="sr-bento-left relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#072018] via-[#0B3124] to-[#124634] text-[#F5F3EC] p-7 sm:p-10 lg:p-12 shadow-xl">
          <div className="pointer-events-none absolute inset-y-0 right-0 w-full md:w-[54%] opacity-40 md:opacity-95">
            <img
              src="/images/auth-family.jpg"
              onError={(e) => {
                e.currentTarget.src = '/images/final-cta-care.jpg';
              }}
              alt="Indian family exploring healthcare options together"
              className="h-full w-full object-cover object-[50%_26%]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-[#0B3124] via-[#0B3124]/80 to-transparent"
            />
          </div>

          <div className="relative z-10 max-w-md space-y-4">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-[1.1]">
              Better Care.
              <span className="block text-[#6EE7B7]">A Healthier You.</span>
            </h2>
            <p className="text-sm text-[#C2D6CC] leading-relaxed">
              Your journey to clear, transparent healthcare decisions starts here.
            </p>
            <div className="pt-1">
              <Link
                to="/app"
                className="inline-flex items-center gap-2 rounded-full bg-[#6EE7B7] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#08241A] hover:brightness-95"
              >
                <span>{t.landing.ctaVoice}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom 2-Column Split: Guidance Checklist + Live Discovery */}
        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="sr-bento-left lg:col-span-5 rounded-3xl border border-[#E4E2DA] bg-white p-7 space-y-5">
            <h3 className="text-2xl font-bold tracking-tight text-[#08241A]">
              {t.landing.aiTitle}{' '}
              <span className="text-[#14533C]">{t.landing.aiTitleAccent}</span>
            </h3>
            <ul className="space-y-3">
              {t.landing.aiChecklist.map((item) => (
                <li key={item} className="flex items-center gap-2.5 text-sm text-[#35483F]">
                  <CheckCircle2 className="w-4 h-4 text-[#14533C] shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="sr-bento-right lg:col-span-7 rounded-3xl border border-[#E4E2DA] bg-white p-7 flex flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-2xl font-bold tracking-tight text-[#08241A]">
                {t.landing.nearbyTitle}{' '}
                <span className="text-[#14533C]">{t.landing.nearbyTitleAccent}</span>
              </h3>
              <Link
                to="/app/discover"
                className="inline-flex items-center gap-1 rounded-full border border-[#D4E2DA] bg-[#F6F5F0] px-3.5 py-1.5 text-xs font-semibold text-[#14533C] hover:bg-[#E8F3ED]"
              >
                <span>{t.landing.viewAll}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {facilities.length === 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {[
                  { title: 'Hospitals & Clinics', sub: 'Search by specialty', to: '/app/discover' },
                  { title: 'Doctor Connect', sub: 'Verified practitioners', to: '/app/consults' },
                  { title: 'Cost Compare', sub: 'CGHS & quote ranges', to: '/app/costs' },
                ].map((item) => (
                  <Link
                    key={item.title}
                    to={item.to}
                    className="rounded-2xl border border-[#E4E2DA] bg-[#FAF9F5] p-4 flex flex-col justify-between gap-3 hover:border-[#14533C]/45"
                  >
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E1F2EA] text-[#14533C]">
                      <Stethoscope className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-[#08241A]">{item.title}</p>
                      <p className="text-[11px] text-[#4A5D54] mt-0.5">{item.sub}</p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {facilities.map((facility) => (
                  <Link
                    key={facility.id}
                    to={`/app/providers/${facility.id}`}
                    className="rounded-2xl border border-[#E4E2DA] bg-[#FAF9F5] p-4 flex flex-col justify-between gap-3 hover:border-[#14533C]/45"
                  >
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E1F2EA] text-[#14533C]">
                      <Building2 className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#08241A] line-clamp-2">
                        {facility.name}
                      </p>
                      <p className="text-[11px] text-[#4A5D54] mt-1 truncate">
                        {[facility.area, facility.city].filter(Boolean).join(', ')}
                      </p>
                      {facility.distanceKm != null && (
                        <p className="text-[11px] font-semibold text-[#14533C] mt-0.5">
                          {facility.distanceKm.toFixed(1)} km
                        </p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
