import { Heart, ShieldCheck } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

export function AuthTrustStrip() {
  const { t } = useI18n();

  return (
    <footer className="sr-auth-trust relative z-10 border-t border-showcase-border/70 bg-showcase-bgDeep/80 backdrop-blur-sm">
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8 py-4 flex flex-wrap items-center justify-center sm:justify-between gap-4 text-xs text-showcase-textSecondary">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-showcase-accent shrink-0" aria-hidden="true" />
          <span>{t.auth.trustItems[0]}</span>
        </div>

        <span className="hidden sm:inline-block h-4 w-px bg-showcase-border" aria-hidden="true" />

        <div className="flex items-center gap-2">
          <span
            className="inline-flex h-4 w-5 flex-col overflow-hidden rounded-[2px] border border-showcase-border"
            aria-hidden="true"
          >
            <span className="h-1/3 w-full bg-[#FF9933]" />
            <span className="h-1/3 w-full bg-white" />
            <span className="h-1/3 w-full bg-[#138808]" />
          </span>
          <span>{t.auth.trustItems[1]}</span>
        </div>

        <span className="hidden sm:inline-block h-4 w-px bg-showcase-border" aria-hidden="true" />

        <div className="flex items-center gap-2">
          <Heart className="w-4 h-4 text-showcase-accent shrink-0" aria-hidden="true" />
          <span>{t.auth.trustItems[2]}</span>
        </div>
      </div>
    </footer>
  );
}
