import { ArrowRight } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { animateConnectedProgress, prefersReducedMotion, useGSAP } from '../../../animations';
import { GlassCard, SectionHeading, ShowcaseSection } from '../../../components/showcase';
import { useI18n } from '../../../i18n/I18nContext';

export function FamilySupportSection() {
  const { t } = useI18n();
  const scopeRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!scopeRef.current || prefersReducedMotion()) return;
      animateConnectedProgress(scopeRef.current);
    },
    { scope: scopeRef }
  );

  return (
    <ShowcaseSection>
      <div ref={scopeRef} className="space-y-10">
        <div className="max-w-3xl">
          <SectionHeading
            title={`${t.landing.connectedTitle} ${t.landing.connectedAccent}`}
            subtitle={t.landing.connectedDesc}
          />
        </div>

        {/* Subtle Connected Progress Line */}
        <div className="h-4 w-full overflow-hidden" aria-hidden="true">
          <svg viewBox="0 0 900 12" preserveAspectRatio="none" className="w-full h-full">
            <line x1="0" y1="6" x2="900" y2="6" stroke="rgba(190,255,205,0.14)" strokeWidth="2" />
            <path
              d="M 0 6 L 900 6"
              fill="none"
              stroke="#D5F64A"
              strokeWidth="2.5"
            />
          </svg>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {t.landing.connectedCards.map((card) => (
            <Link key={card.to} to={card.to} className="sr-connected-card block group">
              <GlassCard interactive className="h-full flex flex-col justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-showcase-textPrimary group-hover:text-showcase-accent transition-colors">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm text-showcase-textSecondary leading-relaxed">
                    {card.desc}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-showcase-accent">
                  <span>{t.landing.openWebApp}</span>
                  <ArrowRight
                    className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </GlassCard>
            </Link>
          ))}
        </div>
      </div>
    </ShowcaseSection>
  );
}
