import { Droplets, Globe2, HeartHandshake, ShieldCheck, Stethoscope, Users } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EASE_SMOOTH, gsap, prefersReducedMotion, useGSAP } from '../../../animations';

const PORTAL_TABS = [
  {
    label: 'Patient',
    desc: 'Copilot, discovery, costs, BillXray, vault and family care.',
    to: '/app',
  },
  {
    label: 'Provider',
    desc: 'Facility profile, pricing, consult slots and quotation replies.',
    to: '/provider',
  },
  {
    label: 'Admin',
    desc: 'Verification queues, price moderation, schemes and audit logs.',
    to: '/admin',
  },
];

export function CareBentoSection() {
  const scopeRef = useRef<HTMLElement>(null);
  const tabCardRef = useRef<HTMLDivElement>(null);
  const [revoked, setRevoked] = useState(false);
  const [activePortal, setActivePortal] = useState(0);

  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;

      gsap.from('.sr-bento-head', {
        y: 34,
        autoAlpha: 0,
        duration: 0.75,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity,visibility',
        scrollTrigger: {
          trigger: '.sr-bento-head',
          start: 'top 84%',
          once: true,
        },
      });

      gsap.from('.sr-bento-card', {
        y: 44,
        scale: 0.94,
        rotateX: -18,
        transformPerspective: 950,
        transformOrigin: 'top center',
        autoAlpha: 0,
        stagger: 0.09,
        duration: 0.7,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity,visibility',
        scrollTrigger: {
          trigger: '.sr-bento-grid',
          start: 'top 82%',
          once: true,
        },
      });

      gsap.from('.sr-portal-reveal', {
        y: 36,
        scale: 0.97,
        autoAlpha: 0,
        stagger: 0.1,
        duration: 0.75,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity,visibility',
        scrollTrigger: {
          trigger: '.sr-portal-wrap',
          start: 'top 84%',
          once: true,
        },
      });
    },
    { scope: scopeRef }
  );

  const handleSelectPortal = (idx: number) => {
    setActivePortal(idx);
    if (tabCardRef.current && !prefersReducedMotion()) {
      gsap.fromTo(
        tabCardRef.current,
        { x: 30, autoAlpha: 0 },
        { x: 0, autoAlpha: 1, duration: 0.32, clearProps: 'transform,opacity,visibility' }
      );
    }
  };

  const currentPortal = PORTAL_TABS[activePortal];

  return (
    <section
      id="care"
      ref={scopeRef}
      className="relative overflow-hidden bg-[#E5F1EC] text-[#07221E] py-24 px-5 sm:px-8 border-t border-[#0c766b]/15"
      style={{
        backgroundImage:
          'radial-gradient(circle at 18% 15%, rgba(111, 242, 205, 0.25), transparent 48%), radial-gradient(circle at 85% 80%, rgba(12, 118, 107, 0.12), transparent 50%)',
      }}
    >
      <div className="max-w-[1320px] mx-auto">
        <div className="sr-bento-head mb-9 space-y-3">
          <span className="inline-flex items-center rounded-full border border-[#0c766b]/25 bg-[#0c766b]/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-[#0c766b]">
            FULL CARE ECOSYSTEM
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] text-[#062420]">
            Care doesn&apos;t end at the bill
          </h2>
        </div>

        <div className="sr-bento-grid grid md:grid-cols-3 gap-5">
          <Link
            to="/app/assistance"
            className="sr-bento-card group md:col-span-2 rounded-3xl border border-[#6ff2cd]/30 bg-[#052925] p-7 shadow-[0_18px_50px_rgba(2,42,40,0.18)] hover:border-[#6ff2cd] hover:-translate-y-1 transition-all text-white"
          >
            <div className="flex items-center gap-3 mb-3">
              <span className="h-10 w-10 rounded-xl bg-[#6ff2cd]/15 border border-[#6ff2cd]/30 flex items-center justify-center text-[#6ff2cd]">
                <HeartHandshake className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6ff2cd]">
                Schemes &amp; NGOs
              </span>
            </div>
            <h3 className="text-2xl font-bold text-white mb-2 group-hover:text-[#6ff2cd] transition-colors">
              AyushmanMatch and assistance
            </h3>
            <p className="text-sm sm:text-base text-[#b8d8d2] leading-relaxed">
              Rule-based guidance for PM-JAY, 70+ Vay Vandana, MP Niramayam, national relief funds and NGOs. Eligibility is confirmed officially.
            </p>
          </Link>

          <div className="sr-bento-card rounded-3xl border border-[#0c766b]/20 bg-[#D7EAE3] p-7 shadow-[0_14px_40px_rgba(7,34,30,0.08)] flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <span className="h-10 w-10 rounded-xl bg-[#022a28] flex items-center justify-center text-[#6ff2cd]">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#0c766b]">
                  DPDP Vault
                </span>
              </div>
              <h3 className="text-2xl font-bold text-[#062420] mb-2">Medical Vault</h3>
              <p className="text-sm text-[#395852]">
                {revoked
                  ? 'Access revoked. The link no longer opens.'
                  : 'Report shared with a doctor for 24 hours.'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={revoked}
                onClick={() => setRevoked(true)}
                className="rounded-full bg-[#022a28] px-4 py-2 text-xs font-semibold text-[#6ff2cd] hover:brightness-110 disabled:opacity-60"
              >
                {revoked ? 'Revoked' : 'Revoke access'}
              </button>
              <Link to="/app/vault" className="text-xs font-semibold text-[#0c766b] hover:underline">
                Open Vault →
              </Link>
            </div>
          </div>

          <Link
            to="/app/family"
            className="sr-bento-card group rounded-3xl border border-[#0c766b]/20 bg-[#F3F9F6] p-7 shadow-[0_14px_40px_rgba(7,34,30,0.07)] hover:border-[#0c766b] hover:-translate-y-1 transition-all"
          >
            <div className="flex items-center gap-3 mb-3">
              <span className="h-10 w-10 rounded-xl bg-[#0c766b]/15 border border-[#0c766b]/25 flex items-center justify-center text-[#0c766b]">
                <Users className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#0c766b]">
                Consent-first
              </span>
            </div>
            <h3 className="text-2xl font-bold text-[#062420] mb-2 group-hover:text-[#0c766b] transition-colors">
              Family Care
            </h3>
            <p className="text-sm text-[#44625D]">Adults join only with their own consent.</p>
          </Link>

          <Link
            to="/app/blood"
            className="sr-bento-card group rounded-3xl border border-[#c92a30]/20 bg-[#FDF3F2] p-7 shadow-[0_14px_40px_rgba(7,34,30,0.07)] hover:border-[#c92a30]/50 hover:-translate-y-1 transition-all"
          >
            <div className="flex items-center gap-3 mb-3">
              <span className="h-10 w-10 rounded-xl bg-[#c92a30]/12 border border-[#c92a30]/25 flex items-center justify-center text-[#b42329]">
                <Droplets className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#b42329]">
                eRaktKosh
              </span>
            </div>
            <h3 className="text-2xl font-bold text-[#062420] mb-2 group-hover:text-[#b42329] transition-colors">
              Blood Connect
            </h3>
            <p className="text-sm text-[#44625D]">
              Live stock on eRaktKosh and masked donor matching.
            </p>
          </Link>

          <Link
            to="/app/consults"
            className="sr-bento-card group rounded-3xl border border-[#0c766b]/20 bg-[#F3F9F6] p-7 shadow-[0_14px_40px_rgba(7,34,30,0.07)] hover:border-[#0c766b] hover:-translate-y-1 transition-all"
          >
            <div className="flex items-center gap-3 mb-3">
              <span className="h-10 w-10 rounded-xl bg-[#0c766b]/15 border border-[#0c766b]/25 flex items-center justify-center text-[#0c766b]">
                <Stethoscope className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#0c766b]">
                Verified Doctors
              </span>
            </div>
            <h3 className="text-2xl font-bold text-[#062420] mb-2 group-hover:text-[#0c766b] transition-colors">
              Doctor Connect
            </h3>
            <p className="text-sm text-[#44625D]">
              Consults built around the 2020 telemedicine rules.
            </p>
          </Link>
        </div>

        {/* SehatRoute Global Callout */}
        <div className="sr-portal-reveal mt-10 rounded-3xl border border-[#6ff2cd]/30 bg-[#052925] p-7 shadow-[0_18px_50px_rgba(2,42,40,0.18)] flex flex-wrap items-center justify-between gap-4 text-white">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6ff2cd]">
              <Globe2 className="w-4 h-4" aria-hidden="true" />
              SehatRoute Global
            </span>
            <h3 className="text-xl sm:text-2xl font-bold">
              World-Class Healthcare in India. Your Entire Journey, Taken Care Of.
            </h3>
            <p className="text-xs sm:text-sm text-[#b8d8d2]">
              International medical travel concierge: verified hospital proposals, separated fee breakdowns, Medical e-Visa checklist, and coordinated travel.
            </p>
          </div>
          <Link
            to="/global"
            className="rounded-full bg-[#6ff2cd] px-5 py-2.5 text-xs font-semibold text-[#022a28] hover:brightness-95"
          >
            Explore SehatRoute Global →
          </Link>
        </div>

        {/* Three Portals Switcher */}
        <div className="sr-portal-wrap mt-20">
          <h2 className="sr-portal-reveal text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] text-[#062420] mb-5">
            Three portals, one trusted record
          </h2>

          <div className="sr-portal-reveal flex flex-wrap gap-2">
            {PORTAL_TABS.map((tab, idx) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => handleSelectPortal(idx)}
                className={`rounded-full px-5 py-2.5 text-sm font-semibold border transition-colors ${
                  activePortal === idx
                    ? 'bg-[#022a28] border-[#022a28] text-[#6ff2cd]'
                    : 'border-[#0c766b]/30 bg-[#F3F9F6] text-[#07221E] hover:border-[#0c766b]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            ref={tabCardRef}
            className="sr-portal-reveal mt-5 rounded-3xl border border-[#6ff2cd]/25 bg-[#052925] p-7 shadow-[0_18px_50px_rgba(2,42,40,0.18)] flex flex-wrap items-center justify-between gap-4 text-white"
          >
            <p className="text-lg sm:text-2xl font-medium text-[#e9fbf6]">{currentPortal.desc}</p>
            <Link
              to={currentPortal.to}
              className="rounded-full bg-[#6ff2cd] px-5 py-2.5 text-xs font-semibold text-[#022a28] hover:brightness-95"
            >
              Open {currentPortal.label} Portal →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
