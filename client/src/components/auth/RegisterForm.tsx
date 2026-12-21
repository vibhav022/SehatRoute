import { ArrowRight, Loader2, Mail, User } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, type UserRole } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { ApiError } from '../../lib/api';
import { PasswordInput } from './PasswordInput';

function getRoleRedirect(role: UserRole): string {
  if (role === 'admin') return '/admin';
  if (role === 'provider') return '/provider';
  return '/app';
}

export function RegisterForm() {
  const { t, language } = useI18n();
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (password !== confirmPassword) {
      setError(t.auth.confirmPasswordMismatch);
      return;
    }
    if (!consentAccepted) {
      setError(t.auth.consentRequiredError);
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
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-white">
          {t.auth.registerTitle}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-[#9dbbb6]">
          {t.auth.registerSubtitle}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-xs font-medium text-red-200"
        >
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        <div className="space-y-1.5">
          <label htmlFor="sr-reg-name" className="block text-xs font-medium text-[#cde7e3]">
            {t.auth.fullNameLabel}
          </label>
          <div className="relative flex items-center">
            <User
              className="pointer-events-none absolute left-3.5 w-4 h-4 text-[#7aa8a0]"
              aria-hidden="true"
            />
            <input
              id="sr-reg-name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.auth.fullNamePlaceholder}
              className="w-full rounded-xl border border-[#6ff2cd]/25 bg-[#021917]/90 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-[#7aa8a0] focus:border-[#6ff2cd] focus:outline-none focus:ring-1 focus:ring-[#6ff2cd]/40"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="sr-reg-email" className="block text-xs font-medium text-[#cde7e3]">
            {t.auth.emailLabel}
          </label>
          <div className="relative flex items-center">
            <Mail
              className="pointer-events-none absolute left-3.5 w-4 h-4 text-[#7aa8a0]"
              aria-hidden="true"
            />
            <input
              id="sr-reg-email"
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
          id="sr-reg-password"
          label={t.auth.passwordLabel}
          value={password}
          onChange={setPassword}
          placeholder={t.auth.passwordPlaceholder}
          autoComplete="new-password"
          minLength={8}
          hint={t.auth.passwordMinHint}
        />

        <PasswordInput
          id="sr-reg-confirm"
          label={t.auth.confirmPasswordLabel}
          value={confirmPassword}
          onChange={setConfirmPassword}
          placeholder={t.auth.passwordPlaceholder}
          autoComplete="new-password"
          minLength={8}
        />

        <label className="flex items-start gap-2.5 rounded-xl border border-[#6ff2cd]/20 bg-[#021917]/75 p-3 text-xs text-[#cde7e3] cursor-pointer">
          <input
            type="checkbox"
            checked={consentAccepted}
            onChange={(e) => setConsentAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#6ff2cd]/30 bg-[#021917] accent-[#6ff2cd]"
          />
          <span className="leading-relaxed">
            {t.auth.consentPrefix}{' '}
            <Link to="/privacy-consent" className="font-semibold text-[#6ff2cd] underline">
              {t.auth.consentLink}
            </Link>
            {t.auth.consentSuffix}
          </span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="group w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#6ff2cd] py-3 px-6 text-sm font-semibold text-[#022a28] shadow-[0_0_24px_rgba(111,242,205,0.28)] hover:brightness-95 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6ff2cd]"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>{t.auth.registering}</span>
            </>
          ) : (
            <>
              <span>{t.auth.registerCta}</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <p className="text-center text-xs text-[#9dbbb6] pt-1">
        {t.auth.hasAccountPrompt}{' '}
        <Link to="/login" className="font-semibold text-[#6ff2cd] hover:underline">
          {t.auth.loginLink}
        </Link>
      </p>
    </div>
  );
}
