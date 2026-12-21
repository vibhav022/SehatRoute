import { ChevronDown } from 'lucide-react';
import { useRef, useState } from 'react';
import { useScrollReveal } from '../../../animations';
import { useI18n } from '../../../i18n/I18nContext';

export function FAQSection() {
  const { t } = useI18n();
  const scopeRef = useRef<HTMLElement>(null);

  const orderedFaqs = [...t.landing.faqs]
    .sort((a, b) => {
      const aDiag = /diagnos|निदान/i.test(a.q) ? -1 : 0;
      const bDiag = /diagnos|निदान/i.test(b.q) ? -1 : 0;
      return aDiag - bDiag;
    })
    .slice(0, 7);

  const [openIndex, setOpenIndex] = useState<number | null>(0);

  useScrollReveal({
    scopeRef,
    selector: '.sr-faq-item',
    y: 18,
    stagger: 0.06,
    start: 'top 85%',
  });

  return (
    <section id="faq" ref={scopeRef} className="bg-[#F6F5F0] text-[#08241A] py-16 sm:py-20">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 space-y-10">
        <div className="text-center space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#14533C]">
            {t.landing.faqEyebrow}
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#08241A]">
            {t.landing.faqTitle}
          </h2>
        </div>

        <div className="space-y-3">
          {orderedFaqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.q}
                className="sr-faq-item rounded-2xl border border-[#E4E2DA] bg-white overflow-hidden shadow-sm"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="text-sm sm:text-base font-semibold text-[#08241A]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#14533C] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-[#4A5D54] leading-relaxed border-t border-[#E4E2DA] pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
