import { ChevronDown, LogOut, Menu, Settings, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { LanguageToggle } from '../shared/HeaderControls';
import { NotificationBell } from '../shared/NotificationBell';

interface AdminHeaderProps {
  onOpenMobileMenu: () => void;
}

export function AdminHeader({ onOpenMobileMenu }: AdminHeaderProps) {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const routeTitles: Record<string, string> = {
    '/admin': t.adminPortal.nav.dashboard,
    '/admin/facilities': t.adminPortal.nav.facilities,
    '/admin/prices': t.adminPortal.nav.prices,
    '/admin/assistance': t.adminPortal.nav.assistance,
    '/admin/blood-reviews': t.adminPortal.nav.bloodReviews,
    '/admin/audit': t.adminPortal.nav.auditLogs,
    '/admin/settings': t.adminPortal.nav.settings,
  };

  const pageTitle = routeTitles[location.pathname] ?? t.portals.admin;
  const displayName = user?.name ?? 'Admin';
  const initial = displayName.trim().charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-30 h-[72px] border-b border-admin-border bg-admin-bg/95 backdrop-blur-md px-4 sm:px-7 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open admin navigation"
          className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-admin-border bg-admin-card text-admin-textPrimary"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <span className="hidden sm:inline text-xs text-admin-textMuted">{t.portals.admin} /</span>
          <h1 className="text-sm sm:text-base font-semibold text-admin-textPrimary truncate">
            {pageTitle}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <NotificationBell />
        <LanguageToggle variant="dark" />

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            className="inline-flex items-center gap-2 rounded-full border border-admin-border bg-admin-card pl-1.5 pr-3 py-1 text-xs font-medium text-admin-textPrimary hover:border-admin-green/50"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-admin-lime text-admin-bg font-bold text-xs">
              {initial}
            </span>
            <span className="hidden sm:inline max-w-[140px] truncate">{displayName}</span>
            <ChevronDown className="w-3.5 h-3.5 text-admin-textSecondary" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-admin-border bg-admin-elevated p-2 shadow-xl z-50 space-y-1">
              <div className="px-3 py-2 border-b border-admin-border mb-1">
                <p className="text-xs font-semibold text-admin-textPrimary truncate">{displayName}</p>
                <p className="text-[11px] text-admin-textMuted truncate">{user?.email}</p>
              </div>
              <Link
                to="/admin/settings"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-admin-textSecondary hover:bg-admin-card hover:text-admin-textPrimary"
              >
                <Settings className="w-3.5 h-3.5 text-admin-lime" aria-hidden="true" />
                <span>{t.adminPortal.nav.settings}</span>
              </Link>
              <Link
                to="/privacy-consent"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-admin-textSecondary hover:bg-admin-card hover:text-admin-textPrimary"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-admin-lime" aria-hidden="true" />
                <span>{t.common.privacyConsent}</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  void logout().then(() => navigate('/login'));
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-red-300 hover:bg-red-950/40"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.patientPortal.profileMenu.logout}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
