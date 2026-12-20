import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PhasePlaceholderCard } from '../../components/shared/PhasePlaceholderCard';
import { useAuth, type UserRole } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { ApiError } from '../../lib/api';

function getRoleRedirect(role: UserRole): string {
  if (role === 'admin') return '/admin';
  if (role === 'provider') return '/provider';
  return '/app';
}

const DEMO_HINTS: Array<{ label: string; email: string; pass: string }> = [
  { label: 'Admin', email: 'admin@sehatroute.demo', pass: 'AdminDemo@2026' },
  { label: 'Provider', email: 'provider@sehatroute.demo', pass: 'ProviderDemo@2026' },
  { label: 'Patient', email: 'patient@sehatroute.demo', pass: 'PatientDemo@2026' },
];

export function LoginPage() {
  const { t } = useI18n();
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(getRoleRedirect(user.role), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10 space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t.common.login}</h1>
          <p className="mt-1 text-xs text-slate-500">
            Sign in to access your SehatRoute portal.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : t.common.login}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs pt-1">
          <Link to="/register" className="font-semibold text-teal-700 hover:underline">
            {t.common.register}
          </Link>
          <Link to="/" className="text-slate-500 hover:underline">
            {t.common.backHome}
          </Link>
        </div>
      </div>

      {/* Subtle Demo Login Hints (Development Only) */}
      {import.meta.env.DEV && (
        <div className="rounded-xl border border-slate-200 bg-white/80 p-4 space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Hackathon Demo Accounts (Click to Fill)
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
                className="rounded-lg border border-slate-200 bg-canvas px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-500 hover:text-teal-800 transition-colors"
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

export function RegisterPage() {
  const { t, language } = useI18n();
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!consentAccepted) {
      setError('Please accept the DPDP privacy & non-diagnostic consent to continue.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await register({
        name,
        email,
        password,
        preferred_lang: language,
        consent_accepted: true,
      });
      navigate(getRoleRedirect(user.role), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to register');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t.common.register}</h1>
          <p className="mt-1 text-xs text-slate-500">
            Create a Patient & Family account with DPDP consent.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Sharma"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Password (min 8 characters)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-canvas p-3 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
            />
            <span>
              I consent to SehatRoute processing my account for healthcare navigation under the{' '}
              <Link to="/privacy-consent" className="font-semibold text-teal-700 underline">
                DPDP Privacy Policy
              </Link>
              , and understand SehatRoute is non-diagnostic.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {submitting ? 'Creating account...' : t.common.register}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs pt-1">
          <Link to="/login" className="font-semibold text-teal-700 hover:underline">
            {t.common.login}
          </Link>
          <Link to="/" className="text-slate-500 hover:underline">
            {t.common.backHome}
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PrivacyConsentPage() {
  const { t } = useI18n();
  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-4">
      <PhasePlaceholderCard
        moduleName={t.common.privacyConsent}
        phaseTag="Phase 1 — DPDP Governance"
        summary="Transparent DPDP Act consent center explaining how SehatRoute scrubs PII before AI calls, stores documents privately outside web roots, and lets users revoke consent."
        plannedFeatures={[
          'Granular consent toggles (AI Copilot, Document OCR, Donor Visibility)',
          'PII scrubbing guarantee (phones, emails, 12-digit IDs)',
          'Private non-public document storage policy',
          'Full consent grant & revocation history',
        ]}
      />
      <Link to="/" className="inline-block text-sm font-semibold text-teal-700 hover:underline">
        {t.common.backHome}
      </Link>
    </div>
  );
}
