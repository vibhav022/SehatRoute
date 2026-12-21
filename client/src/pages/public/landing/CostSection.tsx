import { useRef, useState } from 'react';
import { EASE_SMOOTH, gsap, prefersReducedMotion, useGSAP } from '../../../animations';

function formatInr(n: number) {
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

export function CostSection() {
  const scopeRef = useRef<HTMLElement>(null);
  const [rent, setRent] = useState(8000);
  const total = rent * 3 + 100000;
  const insurerPays = Math.min(rent, 5000) * 3 + 100000 * Math.min(1, 5000 / rent);
  const outOfPocket = total - insurerPays;

  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;

      gsap.from('.sr-cost-left > *', {
        y: 36,
        autoAlpha: 0,
        stagger: 0.1,
        duration: 0.75,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity,visibility',
        scrollTrigger: {
          trigger: scopeRef.current,
          start: 'top 78%',
          once: true,
        },
      });

      gsap.from('.sr-cost-card', {
        y: 48,
        scale: 0.94,
        rotateX: -12,
        transformPerspective: 1000,
        autoAlpha: 0,
        duration: 0.85,
        ease: EASE_SMOOTH,
        clearProps: 'transform,opacity,visibility',
        scrollTrigger: {
          trigger: '.sr-cost-card',
          start: 'top 82%',
          once: true,
        },
      });

      gsap.from('.sr-cost-bar', {
        scaleX: 0,
        transformOrigin: 'left center',
        stagger: 0.15,
        duration: 0.9,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: '.sr-cost-card',
          start: 'top 78%',
          once: true,
        },
      });
    },
    { scope: scopeRef }
  );

  return (
    <section
      id="cost"
      ref={scopeRef}
      className="relative overflow-hidden bg-[#F3F7F4] text-[#092420] py-24 px-5 sm:px-8 border-t border-[#0c766b]/15"
      style={{
        backgroundImage:
          'radial-gradient(circle at 80% 30%, rgba(111, 242, 205, 0.22), transparent 55%)',
      }}
    >
      <div className="max-w-[1320px] mx-auto grid lg:grid-cols-12 gap-12 items-center">
        <div className="sr-cost-left lg:col-span-6 space-y-5">
          <span className="inline-flex items-center rounded-full border border-[#0c766b]/25 bg-[#0c766b]/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-[#0c766b]">
            COST INTELLIGENCE
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold leading-[1.12] tracking-tight text-[#07221E]">
            The room you pick can change what you pay
          </h2>
          <p className="text-base text-[#44625D] leading-relaxed">
            Drag the room rent. Sample: 3 days, ₹5,000 eligible per day, ₹1,00,000 linked charges, proportionate deduction.
          </p>

          <div className="pt-2 space-y-2">
            <label htmlFor="sr-rent-slider" className="block text-sm font-medium text-[#183833]">
              Room rent per day: <strong className="text-[#0c766b]">{formatInr(rent)}</strong>
            </label>
            <input
              id="sr-rent-slider"
              type="range"
              min={3000}
              max={12000}
              step={500}
              value={rent}
              onChange={(e) => setRent(Number(e.target.value))}
              className="w-full accent-[#0c766b] cursor-pointer"
            />
          </div>

          <div className="pt-1">
            <p className="text-xs text-[#55706d]">
              Illustration only. Your policy terms decide.
            </p>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="sr-cost-card rounded-3xl border border-[#6ff2cd]/25 bg-[#062623] p-7 sm:p-8 shadow-[0_24px_70px_rgba(2,42,40,0.22)] space-y-5 text-[#e9fbf6]">
            <p className="text-sm font-medium text-[#9dbbb6]">You may pay from your pocket</p>
            <div className="text-5xl sm:text-6xl font-extrabold text-[#ffb454]">
              {formatInr(outOfPocket)}
            </div>

            <div className="space-y-1.5 pt-2">
              <div className="flex justify-between text-sm text-[#cde7e3]">
                <span>Total bill</span>
                <b className="text-white">{formatInr(total)}</b>
              </div>
              <div className="h-4 rounded-full bg-[#021917] border border-[#6ff2cd]/15 overflow-hidden">
                <div
                  className="sr-cost-bar h-full rounded-full bg-[#0e8272] transition-[width] duration-200"
                  style={{ width: `${Math.min(100, (total / 136000) * 100)}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-sm text-[#cde7e3]">
                <span>Insurer may pay</span>
                <b className="text-[#6ff2cd]">{formatInr(insurerPays)}</b>
              </div>
              <div className="h-4 rounded-full bg-[#021917] border border-[#6ff2cd]/15 overflow-hidden">
                <div
                  className="sr-cost-bar h-full rounded-full bg-[#6ff2cd] transition-[width] duration-200"
                  style={{ width: `${Math.min(100, (insurerPays / 136000) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
