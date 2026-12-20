import {
  ArrowRight,
  Building2,
  Droplets,
  FileScan,
  FolderLock,
  HandHeart,
  IndianRupee,
  MessageSquareHeart,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { NonDiagnosticNotice } from '../../components/shared/NonDiagnosticNotice';
import { PriceTruthBadge } from '../../components/shared/PriceTruthBadge';
import { useI18n } from '../../i18n/I18nContext';

export function LandingPage() {
  const { t } = useI18n();

  const modules = [
    { to: '/app', title: t.nav.copilot, desc: 'Voice & text bilingual care navigation', icon: MessageSquareHeart },
    { to: '/app/discover', title: t.nav.discover, desc: 'ABDM HFR & NMC verified facilities & doctors', icon: Building2 },
    { to: '/app/costs', title: t.nav.costs, desc: 'INR ranges with source & evidence provenance', icon: IndianRupee },
    { to: '/app/documents', title: t.nav.documents, desc: 'BillXray audit & Rx / lab report explainer', icon: FileScan },
    { to: '/app/assistance', title: t.nav.assistance, desc: 'PM-JAY, state schemes & NGO aid matching', icon: HandHeart },
    { to: '/app/consults', title: t.nav.consults, desc: 'Verified slots, teleconsults & free offers', icon: Stethoscope },
    { to: '/app/vault', title: t.nav.vault, desc: 'Private, consent-gated medical record storage', icon: FolderLock },
    { to: '/app/family', title: t.nav.family, desc: 'Multi-member family profiles & care plans', icon: Users },
    { to: '/app/blood', title: t.nav.blood, desc: 'Live blood bank stock & voluntary donors', icon: Droplets },
    { to: '/provider', title: t.portals.provider, desc: 'Provider catalog, quotes & verified consults', icon: UserCheck },
  ];

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-semibold text-teal-800">
              {t.landing.heroBadge}
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
              {t.landing.heroTitle}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              {t.landing.heroSubtitle}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/app"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-700 shadow-sm transition-colors"
              >
                {t.landing.ctaPatient}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/app/discover"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                {t.landing.ctaDiscover}
              </Link>
            </div>
            <div className="pt-2">
              <NonDiagnosticNotice />
            </div>
          </div>

          {/* Provenance Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-canvas p-6 shadow-sm space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                Price-Truth Standard Preview
              </p>
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-slate-900">MRI Brain (Plain)</span>
                  <span className="text-lg font-bold text-teal-700">₹3,500 – ₹6,800</span>
                </div>
                <PriceTruthBadge
                  source="CGHS / Published Tariff"
                  scope="Tier X Metro • Non-contrast"
                  lastChecked="2026-12-01"
                  evidenceLevel="high"
                />
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Every cost estimate in SehatRoute carries explicit source provenance, applicability
                scope, evidence level, and verification date.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Portal Entry Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <h2 className="text-2xl font-bold text-slate-900">{t.landing.portalsHeading}</h2>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { title: t.portals.patient, desc: t.portals.patientDesc, to: '/app', badge: 'Patient' },
            { title: t.portals.provider, desc: t.portals.providerDesc, to: '/provider', badge: 'Doctor / Facility' },
            { title: t.portals.admin, desc: t.portals.adminDesc, to: '/admin', badge: 'Verification' },
          ].map((portal) => (
            <Link
              key={portal.to}
              to={portal.to}
              className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-teal-500 hover:shadow-md transition-all flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <span className="inline-block rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                  {portal.badge}
                </span>
                <h3 className="text-lg font-bold text-slate-900 group-hover:text-teal-700">
                  {portal.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{portal.desc}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700">
                {t.common.openPortal}
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 10-Module Overview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <h2 className="text-2xl font-bold text-slate-900">{t.landing.modulesHeading}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.to + mod.title}
                to={mod.to}
                className="rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-500 hover:shadow-sm transition-all space-y-2"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">{mod.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{mod.desc}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Safety Commitment */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-teal-700" />
            <h2 className="text-xl font-bold text-slate-900">{t.landing.safetyHeading}</h2>
          </div>
          <ul className="grid md:grid-cols-3 gap-4">
            {t.landing.safetyPoints.map((point) => (
              <li
                key={point}
                className="rounded-xl border border-teal-200/70 bg-white p-4 text-sm text-slate-700 leading-relaxed"
              >
                {point}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
