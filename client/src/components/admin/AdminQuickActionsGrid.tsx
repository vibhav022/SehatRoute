import {
  Building2,
  Droplets,
  HandHeart,
  IndianRupee,
  ScrollText,
  Settings,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

export function AdminQuickActionsGrid() {
  const { t } = useI18n();

  const actions = [
    { label: t.adminPortal.quickActions.manageFacilities, icon: Building2, to: '/admin/facilities' },
    { label: t.adminPortal.quickActions.updatePrices, icon: IndianRupee, to: '/admin/prices' },
    { label: t.adminPortal.quickActions.reviewSchemes, icon: HandHeart, to: '/admin/assistance' },
    { label: t.adminPortal.quickActions.checkBloodReviews, icon: Droplets, to: '/admin/blood-reviews' },
    { label: t.adminPortal.quickActions.viewAuditLogs, icon: ScrollText, to: '/admin/audit' },
    { label: t.adminPortal.quickActions.updateSettings, icon: Settings, to: '/admin/settings' },
  ];

  return (
    <div className="rounded-2xl border border-admin-border bg-admin-card p-6 space-y-4 h-full">
      <div className="flex items-center gap-2.5">
        <Zap className="w-4 h-4 text-admin-lime" aria-hidden="true" />
        <h3 className="text-base font-semibold text-admin-textPrimary">
          {t.adminPortal.quickActions.title}
        </h3>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.to}
              to={action.to}
              className="rounded-xl border border-admin-border bg-admin-elevated p-4 flex flex-col items-center justify-center gap-2 text-center hover:border-admin-green/50 transition-colors"
            >
              <Icon className="w-5 h-5 text-admin-lime" aria-hidden="true" />
              <span className="text-xs font-medium text-admin-textPrimary">{action.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
