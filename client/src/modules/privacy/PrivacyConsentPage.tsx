import { Download, ShieldCheck, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ApiError, apiFetch } from '../../lib/api';

interface ConsentItem {
  purpose: 'location' | 'ai_processing' | 'health_profile' | 'doctor_sharing';
  title: string;
  description: string;
  granted: boolean;
  noticeVersion: string;
  updatedAt: string | null;
}

export function PrivacyConsentPage() {
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const [consents, setConsents] = useState<ConsentItem[]>([]);
  const [dpdpNotice, setDpdpNotice] = useState(
    'Privacy-engineering baseline informed by the DPDP Rules, 2025 (G.S.R. 846(E)) — not a legal compliance certification. Security audit logs retain anonymized event metadata for investigation hygiene.'
  );
  const [deleteText, setDeleteText] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadConsents = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await apiFetch<{ consents: ConsentItem[]; dpdpNotice: string }>(
        '/api/privacy/consents'
      );
      setConsents(res.consents);
      setDpdpNotice(res.dpdpNotice);
    } catch {
      // ignore
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadConsents();
  }, [loadConsents]);

  const handleExport = async () => {
    const data = await apiFetch<Record<string, unknown>>('/api/privacy/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sehatroute-my-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-semibold text-teal-800">
          <ShieldCheck className="w-3.5 h-3.5" /> DPDP Privacy & Consent Center
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Your Data & Consent Controls</h1>
        <p className="text-xs text-slate-600 leading-relaxed">{dpdpNotice}</p>
      </div>

      {!isAuthenticated ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3 text-sm">
          <p className="text-slate-700">
            Sign in to toggle granular consents, download your JSON data export, or delete your
            account and uploaded files.
          </p>
          <Link
            to="/login"
            className="inline-block rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white"
          >
            Sign In
          </Link>
        </div>
      ) : (
        <>
          {/* 4 Live Consent Toggles */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Granular Consent Toggles</h2>
            <div className="divide-y divide-slate-100">
              {consents.map((c) => (
                <div key={c.purpose} className="py-3 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900">{c.title}</p>
                    <p className="text-xs text-slate-600">{c.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch('/api/privacy/consents', {
                        method: 'PATCH',
                        body: JSON.stringify({ purpose: c.purpose, granted: !c.granted }),
                      });
                      await loadConsents();
                    }}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors shrink-0 ${
                      c.granted
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                    }`}
                  >
                    {c.granted ? 'Granted' : 'Off'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Data Export */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Download My Data (JSON)</h2>
              <p className="text-xs text-slate-600">
                Exports your profile, consents, care plans, consultations, and document metadata.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleExport()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-600 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              <Download className="w-4 h-4" /> Download JSON
            </button>
          </div>

          {/* Danger Zone: Delete Account */}
          <div className="rounded-2xl border border-red-200 bg-red-50/60 p-5 space-y-3">
            <h2 className="text-sm font-bold text-red-900 flex items-center gap-1.5">
              <Trash2 className="w-4 h-4" /> Danger Zone: Delete Account & Uploaded Files
            </h2>
            <p className="text-xs text-red-800">
              Permanently deletes your account, sessions, consents, shares, and unlinks all
              uploaded files from private storage. Type <strong>DELETE</strong> to confirm.
            </p>
            {deleteError && <p className="text-xs font-semibold text-red-700">{deleteError}</p>}
            <div className="flex flex-wrap gap-2">
              <input
                value={deleteText}
                onChange={(e) => setDeleteText(e.target.value)}
                placeholder="Type DELETE"
                className="rounded-xl border border-red-300 bg-white px-3 py-2 text-xs"
              />
              <button
                type="button"
                disabled={deleteText !== 'DELETE'}
                onClick={async () => {
                  setDeleteError(null);
                  try {
                    await apiFetch('/api/privacy/account', {
                      method: 'DELETE',
                      body: JSON.stringify({ confirmText: 'DELETE' }),
                    });
                    await logout();
                    navigate('/');
                  } catch (err) {
                    setDeleteError(err instanceof ApiError ? err.message : 'Deletion failed');
                  }
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                Delete My Account
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
