import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

export function PriorityCard() {
  const { t } = useI18n();

  return (
    <div className="sr-portal-card rounded-2xl border border-portal-border bg-portal-card p-6 flex flex-col justify-between gap-4 h-full">
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-portal-lime" aria-hidden="true" />
          <h3 className="text-base font-semibold text-portal-textPrimary">
            {t.patientPortal.priority.title}
          </h3>
        </div>
        <p className="text-xs sm:text-sm text-portal-textSecondary leading-relaxed">
          {t.patientPortal.priority.desc}
        </p>
      </div>

      <div>
        <Link
          to="/app/discover"
          className="inline-flex items-center gap-1.5 rounded-full border border-portal-border bg-portal-surface px-4 py-2 text-xs font-semibold text-portal-textPrimary hover:border-portal-lime/60"
        >
          <span>{t.patientPortal.priority.cta}</span>
          <ArrowRight className="w-3.5 h-3.5 text-portal-lime" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
