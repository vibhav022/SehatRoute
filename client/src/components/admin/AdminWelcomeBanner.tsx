import { useI18n } from '../../i18n/I18nContext';

interface AdminWelcomeBannerProps {
  adminName?: string | null;
}

export function AdminWelcomeBanner({ adminName }: AdminWelcomeBannerProps) {
  const { t } = useI18n();
  const display = adminName ? adminName.trim().split(/\s+/)[0] : 'Admin';

  return (
    <section className="relative overflow-hidden rounded-3xl border border-admin-border bg-admin-card p-6 sm:p-8">
      {/* Right-aligned Healthcare Campus Image */}
      <div className="pointer-events-none absolute inset-y-0 right-0 w-full md:w-[46%] opacity-35 md:opacity-80">
        <img
          src="/images/hospital-campus.jpg"
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-admin-card via-admin-card/85 to-transparent"
        />
      </div>

      {/* Subtle static healthcare route SVG */}
      <svg
        viewBox="0 0 600 160"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
        aria-hidden="true"
      >
        <path
          d="M 240 135 C 330 105, 420 115, 535 45"
          fill="none"
          stroke="#8FB28A"
          strokeWidth="1.6"
        />
      </svg>

      <div className="relative z-10 max-w-xl space-y-2.5">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-admin-textPrimary">
          {t.adminPortal.welcome.prefix}{' '}
          <span className="text-admin-lime">{display}!</span>
        </h2>
        <p className="text-sm text-admin-textSecondary">
          {t.adminPortal.welcome.subtitle}
        </p>
        <div className="pt-1">
          <span className="inline-block h-1 w-10 rounded-full bg-admin-lime" />
        </div>
      </div>
    </section>
  );
}
