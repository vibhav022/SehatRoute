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
    <section
      className="sr-portal-card relative overflow-hidden rounded-3xl border border-[#6ff2cd]/25 p-6 sm:p-8 min-h-[195px] flex items-center shadow-[0_20px_50px_rgba(0,0,0,0.35)]"
      style={{
        background: 'linear-gradient(125deg, #063833 0%, #0b5a50 48%, #032421 100%)',
      }}
    >
      {/* Right-aligned Banner Photography */}
      <div className="pointer-events-none absolute inset-y-0 right-0 w-full md:w-[46%] opacity-30 md:opacity-95">
        <img
          src="/images/hero-care.jpg"
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover object-[50%_24%]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-[#084942] via-[#084942]/75 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-1/3 bg-gradient-to-l from-[#032421]/85 to-transparent"
        />
      </div>

      {/* Right handwritten-style watermark */}
      <span
        aria-hidden="true"
        className="pointer-events-none hidden lg:block absolute right-7 bottom-5 text-sm italic font-medium text-[#d7efeb]/75"
      >
        Your Health. Our Priority ♡
      </span>

      <div className="relative z-10 max-w-xl space-y-3.5">
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
          {firstName ? (
            <>
              {t.patientPortal.welcomeBanner.welcomePrefix}{' '}
              <span className="text-[#6ff2cd]">{firstName}!</span>
            </>
          ) : (
            t.patientPortal.welcomeBanner.welcomeGuest
          )}
        </h2>
        <p className="text-sm text-[#d7efeb]/90">
          {t.patientPortal.welcomeBanner.subtitle}
        </p>
        <div className="pt-1">
          <Link
            to="/app/copilot"
            className="inline-flex items-center gap-2 rounded-full bg-[#6ff2cd] px-5 py-2.5 text-sm font-bold text-[#022a28] shadow-[0_6px_20px_rgba(111,242,205,0.3)] hover:brightness-95"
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
