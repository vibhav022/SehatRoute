import { MapPin, ShieldCheck, Users, Zap } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

const BENEFIT_ICONS = [ShieldCheck, Zap, Users, MapPin];

export function AuthStoryPanel() {
  const { t } = useI18n();

  return (
    <div className="relative flex flex-col justify-between gap-8 lg:pr-6">
      <div className="space-y-6">
        <div className="sr-auth-eyebrow inline-flex items-center rounded-full border border-showcase-borderStrong bg-showcase-card/80 px-3.5 py-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.16em] text-showcase-textSecondary">
          {t.auth.eyebrow}
        </div>

        <div className="space-y-0.5">
          <div className="overflow-hidden">
            <h1 className="sr-auth-line text-4xl sm:text-5xl xl:text-[56px] font-bold tracking-tight text-showcase-textPrimary leading-[1.04]">
              {t.auth.headlineLine1}
            </h1>
          </div>
          <div className="overflow-hidden">
            <p className="sr-auth-line text-4xl sm:text-5xl xl:text-[56px] font-bold tracking-tight text-showcase-accent leading-[1.06]">
              {t.auth.headlineLine2}
            </p>
          </div>
        </div>

        <p className="sr-auth-sub text-sm sm:text-base text-showcase-textSecondary max-w-md leading-relaxed">
          {t.auth.subtitle}
        </p>

        {/* 4 Compact Benefit Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {t.auth.benefits.map((item, idx) => {
            const Icon = BENEFIT_ICONS[idx % BENEFIT_ICONS.length];
            return (
              <div
                key={item.title}
                className="sr-auth-benefit rounded-2xl border border-showcase-border bg-showcase-card/70 p-3.5 space-y-2 hover:border-showcase-borderStrong transition-colors"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-showcase-accentSoft text-showcase-accent">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-showcase-textPrimary leading-snug">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-showcase-textSecondary mt-0.5 leading-snug">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Family Photography blended cleanly into dark canvas */}
      <div className="sr-auth-family-wrap relative overflow-hidden rounded-3xl border border-showcase-border/60 bg-showcase-bgDeep h-52 sm:h-64 lg:h-72">
        <img
          src="/images/auth-family.jpg"
          onError={(e) => {
            e.currentTarget.src = '/images/final-cta-care.jpg';
          }}
          alt="Indian family exploring healthcare options together"
          className="h-full w-full object-cover object-[50%_28%]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-showcase-bgDeep via-transparent to-showcase-bgDeep/40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-1/3 bg-gradient-to-l from-showcase-bgDeep/80 to-transparent"
        />
      </div>
    </div>
  );
}
