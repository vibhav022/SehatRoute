import {
  Building,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  Settings,
  Stethoscope,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

interface ProviderMobileNavigationProps {
  open: boolean;
  onClose: () => void;
}

export function ProviderMobileNavigation({ open, onClose }: ProviderMobileNavigationProps) {
  const { t } = useI18n();
  if (!open) return null;

  const navItems = [
    { to: '/provider', label: t.providerPortal.nav.dashboard, icon: LayoutDashboard, end: true },
    { to: '/provider/profile', label: t.providerPortal.nav.profile, icon: Building, end: false },
    { to: '/provider/catalog', label: t.providerPortal.nav.catalog, icon: ClipboardList, end: false },
    { to: '/provider/consults', label: t.providerPortal.nav.consults, icon: Stethoscope, end: false },
    { to: '/provider/quotes', label: t.providerPortal.nav.quotes, icon: FileSpreadsheet, end: false },
    { to: '/provider/settings', label: t.providerPortal.nav.settings, icon: Settings, end: false },
  ];

  return (
    <div className="fixed inset-0 z-50 md:hidden bg-black/70 flex">
      <div className="w-72 max-w-[85vw] h-full border-r border-portal-border bg-portal-sidebar p-5 space-y-5">
        <div className="flex items-center justify-between border-b border-portal-border pb-3">
          <span className="text-sm font-semibold text-portal-textPrimary">
            {t.portals.provider}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close provider navigation"
            className="p-1.5 rounded-lg text-portal-textSecondary hover:bg-portal-card"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-[#203B28] text-portal-lime border border-[rgba(185,214,107,0.22)]'
                      : 'text-portal-textSecondary hover:bg-portal-card'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
