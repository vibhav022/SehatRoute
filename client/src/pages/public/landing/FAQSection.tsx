import { ChevronDown } from 'lucide-react';
import { useRef, useState } from 'react';
import { useScrollReveal } from '../../../animations';
import { GlassCard, SectionHeading, ShowcaseSection } from '../../../components/showcase';
import { useI18n } from '../../../i18n/I18nContext';

export function FAQSection() {
  const { t } = useI18n();
  const scopeRef = useRef<HTMLDivElement>(null);

  // Order FAQ so the non-diagnostic question appears first
  const orderedFaqs = [...t.landing.faqs].sort((a, b) => {
    const aDiag = /diagnos|निदान/i.test(a.q) ? -1 : 0;
    const bDiag = /diagnos|निदान/i.test(b.q) ? -1 : 0;
    return aDiag - bDiag;
  }).slice(0, 7);

  const [openIndex, setOpenIndex] = useState<number | null>(0);

  useScrollReveal({
    scopeRef,
    selector: '.sr-faq-item',
    y: 18,
    stagger: 0.06,
    start: 'top 85%',
  });

  return (
    <ShowcaseSection id="faq" secondaryBg>
      <div ref={scopeRef} className="max-w-4xl mx-auto space-y-10">
        <SectionHeading
          eyebrow={t.landing.faqEyebrow}
          title={t.landing.faqTitle}
          align="center"
        />

        <div className="space-y-3">
          {orderedFaqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <GlassCard key={item.q} className="sr-faq-item overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="text-sm sm:text-base font-semibold text-showcase-textPrimary">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-showcase-accent shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-showcase-textSecondary leading-relaxed border-t border-showcase-border pt-3">
                    {item.a}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      </div>
    </ShowcaseSection>
  );
}
