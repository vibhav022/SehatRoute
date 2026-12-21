import {
  ArrowRight,
  Building2,
  HandHeart,
  ShieldPlus,
  Users,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

export function QuickActionsGrid() {
  const { t } = useI18n();

  const actions = [
    { label: t.patientPortal.quickActions.findHospitals, icon: Building2, to: '/app/discover', external: false },
    { label: t.patientPortal.quickActions.checkSchemes, icon: HandHeart, to: '/app/assistance', external: false },
    { label: t.patientPortal.quickActions.manageFamily, icon: Users, to: '/app/family', external: false },
    { label: 'Emergency Help', icon: ShieldPlus, to: 'tel:112', external: true },
  ];

  return (
    <div className="sr-portal-card rounded-2xl border border-[#6ff2cd]/18 bg-[#052320]/90 backdrop-blur-md p-6 space-y-4 h-full flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-[#6ff2cd]" aria-hidden="true" />
          <h3 className="text-base font-bold text-white">
            {t.patientPortal.quickActions.title}
          </h3>
        </div>
        <Link
          to="/app/discover"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#6ff2cd] hover:underline"
        >
          <span>View All</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {actions.map((action) => {
          const Icon = action.icon;
          const cardClasses =
            'rounded-xl border border-[#6ff2cd]/18 bg-[#031c1a] p-4 flex flex-col items-center justify-center gap-2.5 text-center hover:border-[#6ff2cd]/60 hover:bg-[#07332f] transition-colors';
          return action.external ? (
            <a key={action.to} href={action.to} className={cardClasses}>
              <Icon className="w-5 h-5 text-[#6ff2cd]" aria-hidden="true" />
              <span className="text-xs font-medium text-[#e9fbf6]">{action.label}</span>
            </a>
          ) : (
            <Link key={action.to} to={action.to} className={cardClasses}>
              <Icon className="w-5 h-5 text-[#6ff2cd]" aria-hidden="true" />
              <span className="text-xs font-medium text-[#e9fbf6]">{action.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
