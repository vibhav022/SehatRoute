import { ArrowRight, Mic } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

interface WelcomeBannerProps {
  userName?: string | null;
}

export function WelcomeBanner({ userName }: WelcomeBannerProps) {
  const { t } = useI18n();
  const firstName = userName ? userName.trim().split(/\s+/)[0] : null;

  return (
    <section className="sr-portal-card relative overflow-hidden rounded-3xl border border-portal-border bg-portal-card p-6 sm:p-8 min-h-[215px] flex items-center">
      {/* Right-aligned Banner Photography: natural lighting & full upper-body crop */}
      <div className="pointer-events-none absolute inset-y-0 right-0 w-full md:w-[52%] opacity-35 md:opacity-95">
        <img
          src="/images/hero-care.jpg"
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover object-[50%_26%]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-portal-card via-portal-card/80 to-transparent"
        />
      </div>

      {/* Subtle static location route SVG */}
      <svg
        viewBox="0 0 600 180"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
        aria-hidden="true"
      >
        <path
          d="M 220 155 C 330 120, 420 135, 550 52"
          fill="none"
          stroke="#8FBF78"
          strokeWidth="1.8"
        />
      </svg>

      <div className="relative z-10 max-w-xl space-y-4">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-portal-textPrimary">
          {firstName ? (
            <>
              {t.patientPortal.welcomeBanner.welcomePrefix}{' '}
              <span className="text-portal-lime">{firstName}!</span>
            </>
          ) : (
            t.patientPortal.welcomeBanner.welcomeGuest
          )}
        </h2>
        <p className="text-sm text-portal-textSecondary">
          {t.patientPortal.welcomeBanner.subtitle}
        </p>
        <div>
          <Link
            to="/app/copilot"
            className="inline-flex items-center gap-2 rounded-full bg-portal-lime px-5 py-2.5 text-sm font-semibold text-portal-bg hover:brightness-95"
          >
            <Mic className="w-4 h-4" aria-hidden="true" />
            <span>{t.patientPortal.welcomeBanner.cta}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
