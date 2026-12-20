import { ArrowRight, Building2, CheckCircle2, Hourglass, IndianRupee } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

export interface VerificationQueueItem {
  id: string;
  name: string;
  typeLabel: string;
  createdAt: string;
  to: string;
  kind: 'facility' | 'price';
}

interface VerificationQueueProps {
  items: VerificationQueueItem[];
  totalPendingCount: number;
  loading?: boolean;
}

export function VerificationQueue({
  items,
  totalPendingCount,
  loading = false,
}: VerificationQueueProps) {
  const { t } = useI18n();

  return (
    <div className="rounded-2xl border border-admin-border bg-admin-card p-6 space-y-4 h-full">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Hourglass className="w-4 h-4 text-admin-lime" aria-hidden="true" />
          <h3 className="text-base font-semibold text-admin-textPrimary">
            {t.adminPortal.queue.title}
          </h3>
        </div>
        {totalPendingCount > 0 && (
          <span className="rounded-full border border-admin-border bg-admin-elevated px-3 py-1 text-xs font-medium text-admin-lime">
            {totalPendingCount} {t.adminPortal.queue.pendingSuffix}
          </span>
        )}
      </div>

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-12 rounded-xl bg-admin-elevated animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-admin-border bg-admin-secondary/60 p-6 flex items-center gap-3 text-xs text-admin-textSecondary">
          <CheckCircle2 className="w-5 h-5 text-admin-lime shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold text-admin-textPrimary">{t.adminPortal.queue.emptyTitle}</p>
            <p className="mt-0.5">{t.adminPortal.queue.emptySubtitle}</p>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-admin-border/70">
          {items.slice(0, 5).map((item) => (
            <div
              key={`${item.kind}-${item.id}`}
              className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-admin-elevated text-admin-lime border border-admin-border">
                  {item.kind === 'facility' ? (
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <IndianRupee className="w-4 h-4" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-admin-textPrimary truncate">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-admin-textMuted truncate">
                    {item.typeLabel} •{' '}
                    {new Date(item.createdAt).toLocaleDateString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                </div>
              </div>

              <Link
                to={item.to}
                className="inline-flex items-center gap-1 rounded-full border border-admin-border bg-admin-elevated px-3.5 py-1.5 text-xs font-semibold text-admin-lime hover:border-admin-lime/60 shrink-0"
              >
                <span>{t.adminPortal.queue.review}</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
