import {
  Building2,
  Calendar,
  HandHeart,
  IndianRupee,
  LayoutGrid,
  Upload,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

export function QuickActionsGrid() {
  const { t } = useI18n();

  const actions = [
    { label: t.patientPortal.quickActions.findHospitals, icon: Building2, to: '/app/discover' },
    { label: t.patientPortal.quickActions.compareCosts, icon: IndianRupee, to: '/app/costs' },
    { label: t.patientPortal.quickActions.bookDoctor, icon: Calendar, to: '/app/consults' },
    { label: t.patientPortal.quickActions.checkSchemes, icon: HandHeart, to: '/app/assistance' },
    { label: t.patientPortal.quickActions.uploadBill, icon: Upload, to: '/app/documents' },
    { label: t.patientPortal.quickActions.manageFamily, icon: Users, to: '/app/family' },
  ];

  return (
    <div className="sr-portal-card rounded-2xl border border-portal-border bg-portal-card p-6 space-y-4 h-full">
      <div className="flex items-center gap-2.5">
        <LayoutGrid className="w-4 h-4 text-portal-lime" aria-hidden="true" />
        <h3 className="text-base font-semibold text-portal-textPrimary">
          {t.patientPortal.quickActions.title}
        </h3>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.to}
              to={action.to}
              className="rounded-xl border border-portal-border bg-portal-cardElevated p-4 flex flex-col items-center justify-center gap-2 text-center hover:border-portal-green/50 hover:bg-portal-surface transition-colors"
            >
              <Icon className="w-5 h-5 text-portal-lime" aria-hidden="true" />
              <span className="text-xs font-medium text-portal-textPrimary">{action.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
