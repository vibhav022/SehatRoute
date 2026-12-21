import { Building2, CheckCircle2, Globe2, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../lib/api';

interface VerifiedFacility {
  id: string;
  name: string;
  city: string;
  state: string;
  accreditation: string;
  partnership_status: string;
  international_desk_available: boolean;
  verified_at: string | null;
  services: Array<{ id: string; name: string; specialty: string; category: string }>;
}

const STEPS_14 = [
  'Submit treatment enquiry',
  'Upload medical reports securely',
  'Qualified medical review coordinated',
  'Compare hospital treatment proposals',
  'Select hospital & confirm plan',
  'Arrange Medical e-Visa documentation',
  'Coordinate international flights',
  'Arrange airport pickup',
  'Arrange recovery accommodation',
  'Coordinate hospital appointments',
  'Local transport & concierge',
  'Post-treatment recovery support',
  'Medically approved return travel',
  'Follow-up after returning home',
];

export function GlobalPublicPage() {
  const [facilities, setFacilities] = useState<VerifiedFacility[]>([]);
  const [sourceNote, setSourceNote] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ facilities: VerifiedFacility[]; sourceNote: string }>('/api/global/specialties')
      .then((res) => {
        setFacilities(res.facilities ?? []);
        setSourceNote(res.sourceNote ?? '');
      })
      .catch(() => {
        setSourceNote('Live provider registry unavailable.');
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-[#022a28] text-white min-h-screen pt-24 pb-20 px-5 sm:px-8">
      <div className="max-w-[1320px] mx-auto space-y-16">
        {/* Hero */}
        <section
          className="rounded-3xl border border-[#6ff2cd]/25 p-8 sm:p-12 space-y-6"
          style={{
            background: 'radial-gradient(circle at 80% 25%, #0e8272, #04403c 45%, #022a28 85%)',
          }}
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-[#6ff2cd]/35 bg-[#031f1d]/80 px-4 py-1.5 text-xs font-semibold text-[#6ff2cd]">
            <Globe2 className="w-4 h-4" />
            SEHATROUTE GLOBAL • INTERNATIONAL MEDICAL CONCIERGE
          </span>
          <h1 className="text-4xl sm:text-6xl font-extrabold leading-[1.08] tracking-tight max-w-4xl">
            World-Class Healthcare in India.{' '}
            <span className="text-[#6ff2cd]">Your Entire Journey, Taken Care Of.</span>
          </h1>
          <p className="text-base sm:text-lg text-[#d7efeb] max-w-2xl leading-relaxed">
            Discover verified medical specialists, compare itemized treatment quotations with transparent concierge fees, and coordinate visa, flights, airport pickup, and recovery stay.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/app/global"
              className="rounded-full bg-[#6ff2cd] px-6 py-3 text-sm font-semibold text-[#022a28] hover:brightness-95"
            >
              Submit Treatment Enquiry →
            </Link>
            <Link
              to="/app/discover"
              className="rounded-full border border-[#6ff2cd]/40 px-6 py-3 text-sm font-semibold text-white hover:border-[#6ff2cd]"
            >
              Explore Verified Hospitals
            </Link>
          </div>
        </section>

        {/* Verified Network */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-4xl font-extrabold">Verified Provider Network</h2>
              <p className="text-sm text-[#9dbbb6] mt-1">{sourceNote}</p>
            </div>
          </div>

          {loading ? (
            <p className="text-sm text-[#9dbbb6]">Loading verified hospitals...</p>
          ) : facilities.length === 0 ? (
            <div className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623] p-8 space-y-2">
              <p className="text-base font-bold text-[#ffb454]">
                Verification pending — live partner hospitals are being onboarded
              </p>
              <p className="text-sm text-[#9dbbb6]">
                SehatRoute Global only displays hospitals whose accreditation and international patient desk credentials have been verified in the Admin console. You can still submit an enquiry in the Patient Portal to request a verified hospital quotation.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {facilities.map((f) => (
                <div key={f.id} className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623] p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Building2 className="w-5 h-5 text-[#6ff2cd]" />
                    <span className="rounded-full bg-[#031f1d] border border-[#6ff2cd]/30 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#6ff2cd]">
                      {f.partnership_status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold">{f.name}</h3>
                  <p className="text-xs text-[#9dbbb6]">
                    {f.city}, {f.state} • Accreditation: {f.accreditation.toUpperCase()}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {f.services.slice(0, 4).map((s) => (
                      <span key={s.id} className="rounded-full bg-[#031f1d] px-2.5 py-0.5 text-[11px] text-[#cde7e3]">
                        {s.specialty}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 14-Step Process */}
        <section className="space-y-6">
          <h2 className="text-2xl sm:text-4xl font-extrabold">Complete 14-Step Medical Travel Process</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STEPS_14.map((step, i) => (
              <div key={step} className="rounded-2xl border border-[#6ff2cd]/20 bg-[#052623] p-4 flex items-start gap-3">
                <span className="h-7 w-7 rounded-full bg-[#6ff2cd] text-[#022a28] text-xs font-extrabold flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <p className="text-xs sm:text-sm font-medium text-[#e9fbf6]">{step}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Trust & Privacy */}
        <section className="rounded-3xl border border-[#6ff2cd]/20 bg-[#052623] p-8 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-[#6ff2cd]">
              <ShieldCheck className="w-5 h-5" />
              <span className="text-xs font-bold uppercase tracking-wider">Transparent &amp; Private</span>
            </div>
            <h3 className="text-xl font-bold">Hospital charges, concierge fees &amp; travel stay strictly separated</h3>
            <p className="text-xs sm:text-sm text-[#9dbbb6]">
              Medical records require explicit patient consent per hospital and are never shared with hotels, drivers, or airlines.
            </p>
          </div>
          <Link
            to="/app/global"
            className="inline-flex items-center gap-2 rounded-full bg-[#6ff2cd] px-6 py-3 text-sm font-semibold text-[#022a28]"
          >
            <CheckCircle2 className="w-4 h-4" />
            Open Global Patient Portal
          </Link>
        </section>
      </div>
    </div>
  );
}
