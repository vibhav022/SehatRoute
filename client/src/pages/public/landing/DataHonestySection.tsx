import { useRef } from 'react';
import { gsap, prefersReducedMotion, useGSAP } from '../../../animations';

const METRICS = [
  { target: 4000, decimals: 0, suffix: '', label: 'synthetic training episodes' },
  { target: 78.5, decimals: 1, suffix: '%', label: 'measured coverage of the 80% range' },
  { target: 13.23, decimals: 2, suffix: '%', label: 'median relative error' },
];

export function DataHonestySection() {
  const scopeRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;
      gsap.utils.toArray<HTMLElement>('.sr-data-num', scopeRef.current).forEach((el) => {
        const target = Number(el.dataset.target ?? 0);
        const decimals = Number(el.dataset.decimals ?? 0);
        const suffix = el.dataset.suffix ?? '';
        const obj = { v: 0 };

        gsap.to(obj, {
          v: target,
          duration: 1.5,
          scrollTrigger: {
            trigger: el,
            start: 'top 86%',
            once: true,
          },
          onUpdate: () => {
            el.textContent =
              obj.v.toLocaleString('en-IN', {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
              }) + suffix;
          },
        });
      });
    },
    { scope: scopeRef }
  );

  return (
    <section ref={scopeRef} className="bg-[#022a28] text-white py-24 px-5 sm:px-8 border-b border-white/10">
      <div className="max-w-[1320px] mx-auto space-y-8">
        <div className="space-y-3">
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
            Honest about the data
          </h2>
          <p className="text-base text-[#cde7e3] max-w-2xl">
            The cost model learned from synthetic episodes, and demo facilities are labelled as samples.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {METRICS.map((m) => (
            <div key={m.label} className="space-y-1">
              <div
                className="sr-data-num text-5xl sm:text-6xl font-extrabold text-[#6ff2cd]"
                data-target={m.target}
                data-decimals={m.decimals}
                data-suffix={m.suffix}
              >
                {m.target.toLocaleString('en-IN', {
                  minimumFractionDigits: m.decimals,
                  maximumFractionDigits: m.decimals,
                })}
                {m.suffix}
              </div>
              <p className="text-sm text-[#cde7e3]">{m.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
