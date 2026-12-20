import {
  BadgeCheck,
  Droplets,
  HandHeart,
  IndianRupee,
  LayoutDashboard,
  ScrollText,
  Settings,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

interface AdminMobileNavigationProps {
  open: boolean;
  onClose: () => void;
}

export function AdminMobileNavigation({ open, onClose }: AdminMobileNavigationProps) {
  const { t } = useI18n();
  if (!open) return null;

  const navItems = [
    { to: '/admin', label: t.adminPortal.nav.dashboard, icon: LayoutDashboard, end: true },
    { to: '/admin/facilities', label: t.adminPortal.nav.facilities, icon: BadgeCheck, end: false },
    { to: '/admin/prices', label: t.adminPortal.nav.prices, icon: IndianRupee, end: false },
    { to: '/admin/assistance', label: t.adminPortal.nav.assistance, icon: HandHeart, end: false },
    { to: '/admin/blood-reviews', label: t.adminPortal.nav.bloodReviews, icon: Droplets, end: false },
    { to: '/admin/audit', label: t.adminPortal.nav.auditLogs, icon: ScrollText, end: false },
    { to: '/admin/settings', label: t.adminPortal.nav.settings, icon: Settings, end: false },
  ];

  return (
    <div className="fixed inset-0 z-50 md:hidden bg-black/70 flex">
      <div className="w-72 max-w-[85vw] h-full border-r border-admin-border bg-admin-sidebar p-5 space-y-5">
        <div className="flex items-center justify-between border-b border-admin-border pb-3">
          <span className="text-sm font-semibold text-admin-textPrimary">{t.portals.admin}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin navigation"
            className="p-1.5 rounded-lg text-admin-textSecondary hover:bg-admin-card"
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
                      ? 'bg-admin-elevated text-admin-lime border border-admin-border'
                      : 'text-admin-textSecondary hover:bg-admin-card'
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
