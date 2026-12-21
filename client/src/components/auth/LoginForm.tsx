import { ArrowRight, Loader2, Mail } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, type UserRole } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { ApiError } from '../../lib/api';
import { PasswordInput } from './PasswordInput';

function getRoleRedirect(role: UserRole): string {
  if (role === 'admin') return '/admin';
  if (role === 'provider') return '/provider';
  return '/app';
}

function getSafeReturnPath(state: unknown): string | null {
  if (!state || typeof state !== 'object') return null;
  const from = (state as { from?: { pathname?: string } }).from?.pathname;
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')) {
    return from;
  }
  return null;
}

const DEMO_HINTS: Array<{ label: string; email: string; pass: string }> = [
  { label: 'Admin', email: 'admin@sehatroute.demo', pass: 'AdminDemo@2026' },
  { label: 'Provider', email: 'provider@sehatroute.demo', pass: 'ProviderDemo@2026' },
  { label: 'Patient', email: 'patient@sehatroute.demo', pass: 'PatientDemo@2026' },
];

export function LoginForm() {
  const { t } = useI18n();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      const returnPath = getSafeReturnPath(location.state);
      const fallback = getRoleRedirect(user.role);
      const allowedReturn =
        returnPath &&
        ((user.role === 'admin' && returnPath.startsWith('/admin')) ||
          (user.role === 'provider' && returnPath.startsWith('/provider')) ||
          (user.role === 'patient' && returnPath.startsWith('/app')));
      navigate(allowedReturn ? returnPath : fallback, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const returnPath = getSafeReturnPath(location.state);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-white">
          {t.auth.loginTitle}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-[#9dbbb6]">
          {t.auth.loginSubtitle}
        </p>
      </div>

      {returnPath && !error && (
        <div className="rounded-xl border border-[#6ff2cd]/30 bg-[#062d2a] px-3.5 py-2.5 text-xs font-medium text-[#6ff2cd]">
          Please sign in first to continue to your selected SehatRoute feature.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-xs font-medium text-red-200"
        >
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="sr-login-email" className="block text-xs font-medium text-[#cde7e3]">
            {t.auth.emailLabel}
          </label>
          <div className="relative flex items-center">
            <Mail
              className="pointer-events-none absolute left-3.5 w-4 h-4 text-[#7aa8a0]"
              aria-hidden="true"
            />
            <input
              id="sr-login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.auth.emailPlaceholder}
              className="w-full rounded-xl border border-[#6ff2cd]/25 bg-[#021917]/90 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-[#7aa8a0] focus:border-[#6ff2cd] focus:outline-none focus:ring-1 focus:ring-[#6ff2cd]/40"
            />
          </div>
        </div>

        <PasswordInput
          id="sr-login-password"
          label={t.auth.passwordLabel}
          value={password}
          onChange={setPassword}
          placeholder={t.auth.passwordPlaceholder}
          autoComplete="current-password"
        />

        <button
          type="submit"
          disabled={submitting}
          className="group w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#6ff2cd] py-3 px-6 text-sm font-semibold text-[#022a28] shadow-[0_0_24px_rgba(111,242,205,0.28)] hover:brightness-95 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6ff2cd]"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>{t.auth.loggingIn}</span>
            </>
          ) : (
            <>
              <span>{t.auth.loginCta}</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <p className="text-center text-xs text-[#9dbbb6] pt-1">
        {t.auth.noAccountPrompt}{' '}
        <Link to="/register" className="font-semibold text-[#6ff2cd] hover:underline">
          {t.auth.registerLink}
        </Link>
      </p>

      {/* Development-only Demo Quick-Fill (never included in production builds) */}
      {import.meta.env.DEV && (
        <div className="rounded-2xl border border-[#6ff2cd]/20 bg-[#021917]/75 p-3.5 space-y-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7aa8a0]">
            Dev Demo Accounts (Click to Fill)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {DEMO_HINTS.map((hint) => (
              <button
                key={hint.email}
                type="button"
                onClick={() => {
                  setEmail(hint.email);
                  setPassword(hint.pass);
                }}
                className="rounded-lg border border-[#6ff2cd]/25 bg-[#062d2a] px-2.5 py-1.5 text-[11px] font-medium text-[#cde7e3] hover:border-[#6ff2cd] hover:text-[#6ff2cd] transition-colors"
              >
                {hint.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
