import { useRef } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { useAuthEntrance } from '../animations/auth';
import { AuthBackground } from '../components/auth/AuthBackground';
import { AuthStoryPanel } from '../components/auth/AuthStoryPanel';
import { HealthcareShield } from '../components/auth/HealthcareShield';
import { LanguageToggle } from '../components/shared/HeaderControls';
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
      className="relative min-h-screen flex flex-col justify-between text-white overflow-x-hidden"
      style={{
        background: 'radial-gradient(circle at 75% 30%, #0e8272, #04403c 42%, #022a28 76%)',
      }}
    >
      <AuthBackground routePathRef={routePathRef} routeMarkerRef={routeMarkerRef} />
      <HealthcareShield shieldPathRef={shieldPathRef} />

      {/* Compact Top Branding Bar matching Homepage Header */}
      <header className="relative z-20 max-w-[1240px] w-full mx-auto px-5 sm:px-8 pt-6 pb-2 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="sr-auth-brand text-xl font-extrabold tracking-tight flex items-center gap-2 text-white hover:opacity-90"
        >
          <span className="text-[#6ff2cd]">♡</span>
          <span>{t.brand}</span>
        </Link>

        <div className="sr-auth-brand flex items-center gap-3">
          <Link
            to="/"
            className="hidden sm:inline-flex rounded-full border border-[#6ff2cd]/30 bg-[#031f1d]/70 px-4 py-1.5 text-xs font-semibold text-[#cde7e3] hover:border-[#6ff2cd] hover:text-[#6ff2cd] transition-colors"
          >
            ← Back to Home
          </Link>
          <LanguageToggle variant="teal" />
        </div>
      </header>

      {/* Main 2-Column Composition */}
      <main className="relative z-20 flex-1 flex items-center">
        <div className="max-w-[1240px] w-full mx-auto px-5 sm:px-8 py-8 lg:py-10 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <AuthStoryPanel />
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 flex justify-center lg:justify-end">
            <div className="sr-auth-card w-full max-w-[460px] rounded-3xl border border-[#6ff2cd]/30 bg-[#03211f]/88 backdrop-blur-xl p-6 sm:p-8 shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
              <Outlet />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
