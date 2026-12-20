import { Droplets, ExternalLink, Search, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataBadge, type DataBadgeVariant } from '../../components/shared/DataBadge';
import { useAuth } from '../../contexts/AuthContext';
import { ApiError, apiFetch } from '../../lib/api';

const ERAKTKOSH_URL =
  'https://eraktkosh.mohfw.gov.in/BLDAHIMS/bloodbank/stockAvailability.cnt';

interface BloodBankRow {
  id: string;
  name: string;
  is_demo_synthetic: boolean;
  city: string;
  address: string | null;
  phone: string | null;
  components_json: Array<{ group: string; component: string; status: string }>;
  source_name: string | null;
  verification_status: DataBadgeVariant;
  last_updated_at: string | null;
}

interface DonorMatch {
  id: string;
  display_name: string;
  blood_group: string;
  city: string;
  pincode: string | null;
  masked_contact_hint: string;
}

export function BloodConnectPage() {
  const { isAuthenticated, user } = useAuth();
  const [tab, setTab] = useState<'banks' | 'donors'>('banks');
  const [city, setCity] = useState('Indore');
  const [includePending, setIncludePending] = useState(false);
  const [bloodBanks, setBloodBanks] = useState<BloodBankRow[]>([]);
  const [dbOffline, setDbOffline] = useState(false);

  // Donor state
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [matchedDonors, setMatchedDonors] = useState<DonorMatch[]>([]);
  const [donorDisplayName, setDonorDisplayName] = useState(user?.name ?? '');
  const [donorCity, setDonorCity] = useState('Indore');
  const [donorHint, setDonorHint] = useState('••••••3210');
  const [donorConsent, setDonorConsent] = useState(false);
  const [donorMsg, setDonorMsg] = useState<string | null>(null);

  const loadBanks = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (city.trim()) params.set('city', city.trim());
      if (includePending) params.set('includePending', 'true');

      const res = await apiFetch<{ bloodBanks: BloodBankRow[] }>(
        `/api/blood-banks/search?${params.toString()}`
      );
      setDbOffline(false);
      setBloodBanks(res.bloodBanks);
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) setDbOffline(true);
    }
  }, [city, includePending]);

  useEffect(() => {
    void loadBanks();
  }, [loadBanks]);

  const searchDonors = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await apiFetch<{ donors: DonorMatch[] }>(
        `/api/blood/donors/match?city=${encodeURIComponent(city)}&bloodGroup=${encodeURIComponent(bloodGroup)}`
      );
      setMatchedDonors(res.donors);
    } catch {
      // ignore
    }
  }, [isAuthenticated, city, bloodGroup]);

  useEffect(() => {
    if (tab === 'donors') void searchDonors();
  }, [tab, searchDonors]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Blood Connect</h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
          Verified blood bank directory, live eRaktKosh link, and consent-gated voluntary donors.
        </p>
      </div>

      {/* Official eRaktKosh Card */}
      <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="space-y-1 max-w-2xl">
          <p className="font-bold text-red-950 flex items-center gap-1.5">
            <Droplets className="w-4 h-4 text-red-600" /> Official eRaktKosh Live Stock Search
          </p>
          <p className="text-red-900">
            No login required — always check the Last Updated column and confirm directly with the
            blood centre before travelling.
          </p>
        </div>
        <a
          href={ERAKTKOSH_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700"
        >
          Open eRaktKosh Live <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('banks')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'banks' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          Blood Banks ({bloodBanks.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('donors')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'donors' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          Voluntary Donors
        </button>
      </div>

      {tab === 'banks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City (e.g. Indore)"
                className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2"
              />
            </div>
            <label className="inline-flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includePending}
                onChange={(e) => setIncludePending(e.target.checked)}
              />
              <span>Show Pending / Needs Refresh Preview</span>
            </label>
          </div>

          {dbOffline && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
              PostgreSQL is offline — use the official eRaktKosh live search button above.
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            {bloodBanks.map((bb) => (
              <div
                key={bb.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">{bb.name}</span>
                  {bb.is_demo_synthetic && <DataBadge variant="demo" />}
                  <DataBadge variant={bb.verification_status} />
                </div>
                <p className="text-slate-600">
                  {bb.address ?? bb.city} • Contact: {bb.phone ?? 'Verify on eRaktKosh'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(bb.components_json ?? []).map((c, idx) => (
                    <span
                      key={idx}
                      className="rounded-full border border-slate-200 bg-canvas px-2.5 py-0.5 text-[11px]"
                    >
                      {c.group} ({c.component}): <strong>Confirm with Bank</strong>
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">
                  Source: {bb.source_name} • Last Updated:{' '}
                  {bb.last_updated_at ? new Date(bb.last_updated_at).toLocaleDateString() : '—'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'donors' && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {!isAuthenticated ? (
            <div className="lg:col-span-12 rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-800">
                Sign in to register as an opt-in voluntary donor or contact matched donors.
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
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setDonorMsg(null);
                  await apiFetch('/api/blood/donors/register', {
                    method: 'POST',
                    body: JSON.stringify({
                      display_name: donorDisplayName,
                      blood_group: bloodGroup,
                      city: donorCity,
                      consent_to_share_contact: donorConsent,
                      masked_contact_hint: donorHint,
                    }),
                  });
                  setDonorMsg('Donor profile saved with explicit consent.');
                  await searchDonors();
                }}
                className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs"
              >
                <h2 className="text-sm font-bold text-slate-900">Register as Voluntary Donor</h2>
                {donorMsg && (
                  <div className="rounded-lg border border-teal-200 bg-teal-50 p-2 text-teal-900">
                    {donorMsg}
                  </div>
                )}
                <input
                  required
                  value={donorDisplayName}
                  onChange={(e) => setDonorDisplayName(e.target.value)}
                  placeholder="Display Name"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2"
                  >
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    value={donorCity}
                    onChange={(e) => setDonorCity(e.target.value)}
                    placeholder="City"
                    className="rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
                <input
                  required
                  value={donorHint}
                  onChange={(e) => setDonorHint(e.target.value)}
                  placeholder="Masked Contact Hint (e.g. ••••••3210)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={donorConsent}
                    onChange={(e) => setDonorConsent(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I explicitly consent to receive in-app donor request notifications (raw phone is
                    never shown publicly).
                  </span>
                </label>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={!donorConsent}
                    className="flex-1 rounded-xl bg-teal-600 py-2 font-semibold text-white disabled:opacity-50"
                  >
                    Save Opt-In Profile
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch('/api/blood/donors/me', { method: 'DELETE' });
                      setDonorMsg('Withdrawn from voluntary donor registry.');
                    }}
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 font-semibold text-red-800"
                  >
                    Withdraw
                  </button>
                </div>
              </form>

              <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">
                    Matched Opted-In Donors ({bloodGroup} in {city})
                  </h2>
                  <ShieldCheck className="w-4 h-4 text-teal-600" />
                </div>
                {matchedDonors.length === 0 ? (
                  <p className="text-slate-500 py-4 text-center">
                    No opted-in donors matched for {bloodGroup} in {city}.
                  </p>
                ) : (
                  matchedDonors.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-slate-200 bg-canvas p-3 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {d.display_name} ({d.blood_group})
                        </p>
                        <p className="text-slate-600">
                          {d.city} • Hint: {d.masked_contact_hint}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/blood/donors/${d.id}/request-contact`, {
                            method: 'POST',
                            body: JSON.stringify({
                              note: `Urgent ${bloodGroup} requirement in ${city}`,
                            }),
                          });
                          setDonorMsg(`Notification sent to ${d.display_name}.`);
                        }}
                        className="rounded-lg bg-teal-600 px-3 py-1.5 font-semibold text-white"
                      >
                        Send Request Notification
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
