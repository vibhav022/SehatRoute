import { ChevronDown, FolderLock, LogOut, Menu, Settings, ShieldCheck, User } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { LanguageToggle, LocationPill } from '../shared/HeaderControls';
import { NotificationBell } from '../shared/NotificationBell';

interface PatientHeaderProps {
  onOpenMobileMenu: () => void;
}

export function PatientHeader({ onOpenMobileMenu }: PatientHeaderProps) {
  const { t } = useI18n();
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const routeTitles: Record<string, string> = {
    '/app': t.patientPortal.nav.dashboard,
    '/app/copilot': t.patientPortal.nav.copilot,
    '/app/discover': t.patientPortal.nav.discover,
    '/app/costs': t.patientPortal.nav.costs,
    '/app/documents': t.patientPortal.nav.documents,
    '/app/vault': t.patientPortal.nav.vault,
    '/app/assistance': t.patientPortal.nav.assistance,
    '/app/consults': t.patientPortal.nav.consultations,
    '/app/family': t.patientPortal.nav.family,
    '/app/blood': t.patientPortal.nav.blood,
    '/app/settings': t.patientPortal.nav.settings,
  };

  const pageTitle = routeTitles[location.pathname] ?? t.portals.patient;
  const displayName = user?.name ?? t.patientPortal.profileMenu.guest;
  const initial = user?.name ? user.name.trim().charAt(0).toUpperCase() : 'G';

  return (
    <header className="sticky top-0 z-30 h-[72px] border-b border-portal-border bg-portal-bg/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-portal-border bg-portal-card text-portal-textPrimary"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
        </button>
        <h1 className="text-sm sm:text-base font-semibold text-portal-textPrimary truncate">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="hidden lg:block">
          <LocationPill />
        </div>

        <NotificationBell />

        <LanguageToggle variant="dark" />

        {/* Profile Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            className="inline-flex items-center gap-2 rounded-full border border-portal-border bg-portal-card pl-1.5 pr-3 py-1 text-xs font-medium text-portal-textPrimary hover:border-portal-green/50"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-portal-lime text-portal-bg font-bold text-xs">
              {initial}
            </span>
            <span className="hidden sm:inline max-w-[130px] truncate">{displayName}</span>
            <ChevronDown className="w-3.5 h-3.5 text-portal-textSecondary" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-portal-border bg-portal-cardElevated p-2 shadow-xl z-50 space-y-1">
              {isAuthenticated ? (
                <>
                  <div className="px-3 py-2 border-b border-portal-border mb-1">
                    <p className="text-xs font-semibold text-portal-textPrimary truncate">
                      {user?.name}
                    </p>
                    <p className="text-[11px] text-portal-textMuted truncate">{user?.email}</p>
                  </div>
                  <Link
                    to="/app/vault"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-portal-textSecondary hover:bg-portal-surface hover:text-portal-textPrimary"
                  >
                    <FolderLock className="w-3.5 h-3.5 text-portal-lime" aria-hidden="true" />
                    <span>{t.patientPortal.profileMenu.profile}</span>
                  </Link>
                  <Link
                    to="/app/settings"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-portal-textSecondary hover:bg-portal-surface hover:text-portal-textPrimary"
                  >
                    <Settings className="w-3.5 h-3.5 text-portal-lime" aria-hidden="true" />
                    <span>{t.patientPortal.profileMenu.settings}</span>
                  </Link>
                  <Link
                    to="/privacy-consent"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-portal-textSecondary hover:bg-portal-surface hover:text-portal-textPrimary"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-portal-lime" aria-hidden="true" />
                    <span>{t.patientPortal.profileMenu.privacy}</span>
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
                </>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-portal-lime hover:bg-portal-surface"
                >
                  <User className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.patientPortal.profileMenu.signIn}</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
