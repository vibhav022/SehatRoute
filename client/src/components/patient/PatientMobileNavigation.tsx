import {
  Building2,
  Droplets,
  FileScan,
  FolderLock,
  HandHeart,
  IndianRupee,
  LayoutDashboard,
  Menu,
  MessageSquareHeart,
  Settings,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';

interface PatientMobileNavigationProps {
  drawerOpen: boolean;
  onOpenDrawer: () => void;
  onCloseDrawer: () => void;
}

export function PatientMobileNavigation({
  drawerOpen,
  onOpenDrawer,
  onCloseDrawer,
}: PatientMobileNavigationProps) {
  const { t } = useI18n();

  const primaryTabs = [
    { to: '/app', label: t.patientPortal.nav.dashboard, icon: LayoutDashboard, end: true },
    { to: '/app/copilot', label: t.patientPortal.nav.copilot, icon: MessageSquareHeart, end: false },
    { to: '/app/discover', label: t.patientPortal.nav.discover, icon: Building2, end: false },
    { to: '/app/costs', label: t.patientPortal.nav.costs, icon: IndianRupee, end: false },
  ];

  const allRoutes = [
    ...primaryTabs,
    { to: '/app/documents', label: t.patientPortal.nav.documents, icon: FileScan, end: false },
    { to: '/app/vault', label: t.patientPortal.nav.vault, icon: FolderLock, end: false },
    { to: '/app/assistance', label: t.patientPortal.nav.assistance, icon: HandHeart, end: false },
    { to: '/app/consults', label: t.patientPortal.nav.consultations, icon: Stethoscope, end: false },
    { to: '/app/family', label: t.patientPortal.nav.family, icon: Users, end: false },
    { to: '/app/blood', label: t.patientPortal.nav.blood, icon: Droplets, end: false },
    { to: '/app/settings', label: t.patientPortal.nav.settings, icon: Settings, end: false },
  ];

  return (
    <>
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden bg-black/70 flex items-end">
          <div className="w-full rounded-t-3xl border-t border-portal-border bg-portal-sidebar p-5 pb-7 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-portal-border pb-3">
              <span className="text-sm font-semibold text-portal-textPrimary">
                {t.portals.patient}
              </span>
              <button
                type="button"
                onClick={onCloseDrawer}
                className="p-1.5 rounded-lg text-portal-textSecondary hover:bg-portal-card"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {allRoutes.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onCloseDrawer}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium ${
                        isActive
                          ? 'bg-portal-surface border-portal-border text-portal-lime'
                          : 'border-portal-border/70 bg-portal-card text-portal-textSecondary'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-portal-border bg-portal-sidebar/95 backdrop-blur-md grid grid-cols-5 h-16"
      >
        {primaryTabs.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[10px] font-medium ${
                  isActive ? 'text-portal-lime' : 'text-portal-textSecondary'
                }`
              }
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="truncate max-w-[68px]">{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={onOpenDrawer}
          className="flex flex-col items-center justify-center gap-1 text-[10px] font-medium text-portal-textSecondary"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
          <span>{t.common.more}</span>
        </button>
      </nav>
    </>
  );
}
