import { useRef } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuthEntrance } from '../animations/auth';
import { AuthBackground } from '../components/auth/AuthBackground';
import { AuthStoryPanel } from '../components/auth/AuthStoryPanel';
import { AuthTrustStrip } from '../components/auth/AuthTrustStrip';
import { HealthcareShield } from '../components/auth/HealthcareShield';
import { LanguageToggle } from '../components/shared/HeaderControls';
import { BrandLogo } from '../components/showcase';
import { useI18n } from '../i18n/I18nContext';

export function AuthLayout() {
  const { t } = useI18n();
  const scopeRef = useRef<HTMLDivElement>(null);
  const shieldPathRef = useRef<SVGPathElement>(null);
  const routePathRef = useRef<SVGPathElement>(null);
  const routeMarkerRef = useRef<SVGCircleElement>(null);

  useAuthEntrance({
    scopeRef,
    shieldPathRef,
    routePathRef,
    routeMarkerRef,
  });

  return (
    <div
      ref={scopeRef}
      className="sr-dark-theme relative min-h-screen flex flex-col justify-between bg-showcase-bgDeep text-showcase-textPrimary overflow-x-hidden"
    >
      <AuthBackground routePathRef={routePathRef} routeMarkerRef={routeMarkerRef} />
      <HealthcareShield shieldPathRef={shieldPathRef} />

      {/* Compact Top Branding Bar */}
      <header className="relative z-20 max-w-[1240px] w-full mx-auto px-5 sm:px-8 pt-6 pb-2 flex items-center justify-between gap-4">
        <div className="sr-auth-brand inline-flex flex-col">
          <BrandLogo variant="dark" label={t.brand} />
          <span className="text-[11px] text-showcase-textSecondary pl-11 -mt-1">
            Your Health. Our Route.
          </span>
        </div>

        <div className="sr-auth-brand flex items-center gap-3">
          <LanguageToggle variant="dark" />
        </div>
      </header>

      {/* Main 2-Column Composition (49% Storytelling / 51% Auth Card) */}
      <main className="relative z-20 flex-1 flex items-center">
        <div className="max-w-[1240px] w-full mx-auto px-5 sm:px-8 py-8 lg:py-10 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <AuthStoryPanel />
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 flex justify-center lg:justify-end">
            <div className="sr-auth-card w-full max-w-[460px] rounded-3xl border border-showcase-borderStrong/80 bg-showcase-card/85 backdrop-blur-xl p-6 sm:p-8 shadow-glass">
              <Outlet />
            </div>
          </div>
        </div>
      </main>

      <AuthTrustStrip />
    </div>
  );
}
