import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { gsap, prefersReducedMotion, useGSAP } from '../../../animations';

const SAMPLE_ROWS = [
  { label: 'Hemoglobin (Hb)', value: '10.4 g/dL (Low)', flagged: false },
  { label: 'WBC Count', value: '7,400 /cumm (Normal)', flagged: false },
  { label: 'Fasting Blood Glucose', value: '138 mg/dL (High)', flagged: true },
  { label: 'Care: Take Rx after meals', value: 'Twice daily', flagged: false },
  { label: 'Parhez: Limit refined sugar', value: 'Diet guidance', flagged: false },
];

export function BillXraySection() {
  const scopeRef = useRef<HTMLElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;
      const numObj = { v: 0 };

      gsap
        .timeline({
          scrollTrigger: {
            trigger: '.sr-xray-card',
            start: 'top 75%',
            end: 'bottom 45%',
            scrub: 0.5,
          },
        })
        .set('.sr-xray-scan', { opacity: 1 })
        .to('.sr-xray-scan', { top: '100%', ease: 'none', duration: 2 })
        .fromTo(
          '.sr-xray-flag',
          { backgroundColor: 'rgba(255, 180, 84, 0)' },
          { backgroundColor: 'rgba(255, 180, 84, 0.28)', duration: 0.4 },
          0.9
        )
        .fromTo(
          numObj,
          { v: 0 },
          {
            v: 3,
            duration: 1,
            onUpdate: () => {
              if (countRef.current) {
                countRef.current.textContent = String(Math.round(numObj.v));
              }
            },
          },
          0.9
        );
    },
    { scope: scopeRef }
  );

  return (
    <section
      id="xray"
      ref={scopeRef}
      className="bg-[#11131B] text-white py-24 px-5 sm:px-8 border-t border-white/10"
      style={{
        backgroundImage:
          'radial-gradient(circle at 20% 45%, rgba(255, 180, 84, 0.12), transparent 52%), radial-gradient(circle at 80% 60%, rgba(111, 242, 205, 0.08), transparent 55%)',
      }}
    >
      <div className="max-w-[1320px] mx-auto grid lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-5">
          <span className="inline-flex items-center rounded-full border border-[#ffb454]/35 bg-[#ffb454]/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-[#ffb454]">
            AI REPORT ANALYZER
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold leading-[1.12] tracking-tight">
            AI Report Analyzer reads what your report really says
          </h2>
          <p className="text-base text-[#b8c4cf] leading-relaxed">
            Private upload of lab reports or prescriptions — Gemini AI extracts conditions, prescribed medicines, and care/parhez guidance.
          </p>

          <div className="pt-4 space-y-1">
            <p className="text-5xl sm:text-6xl font-extrabold text-[#ffb454]">
              <span ref={countRef}>3</span> Key Insights
            </p>
            <p className="text-sm text-[#b8c4cf]">
              out-of-range markers, medicines &amp; parhez points highlighted on this sample report
            </p>
          </div>

          <div className="pt-2">
            <Link
              to="/app/report-analyzer"
              className="inline-block rounded-full bg-[#ffb454] px-6 py-2.5 text-sm font-semibold text-[#11131B] hover:brightness-95"
            >
              Try AI Report Analyzer →
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="sr-xray-card relative overflow-hidden rounded-3xl border border-white/15 bg-[#181B28]/95 backdrop-blur-xl text-[#e9fbf6] p-7 shadow-[0_24px_70px_rgba(0,0,0,0.5)]">
            <div
              aria-hidden="true"
              className="sr-xray-scan pointer-events-none absolute left-0 right-0 top-0 h-1 bg-[#6ff2cd] opacity-0"
              style={{ boxShadow: '0 0 30px 12px rgba(111, 242, 205, 0.55)' }}
            />
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-2xl font-bold text-white">Sample lab report</h3>
              <span className="rounded-full border border-[#6ff2cd]/30 bg-[#11131B] px-3 py-1 text-[11px] font-semibold text-[#6ff2cd]">
                Gemini AI + Parhez
              </span>
            </div>
            <div className="divide-y divide-white/10">
              {SAMPLE_ROWS.map((row) => (
                <div
                  key={row.label}
                  className={`flex justify-between gap-4 py-3.5 px-3 rounded-lg text-sm sm:text-base ${
                    row.flagged ? 'sr-xray-flag bg-[#ffb454]/20 text-[#ffd498] font-semibold' : 'text-[#d3dce6]'
                  }`}
                >
                  <span>{row.label}</span>
                  <b className={row.flagged ? 'text-[#ffb454]' : 'text-white'}>{row.value}</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
