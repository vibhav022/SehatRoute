import { useEffect } from 'react';
import { refreshScrollTriggerSafe } from '../../animations';
import {
  BenefitGrid,
  FinalCTASection,
  GuidanceAndCareBento,
  HeroSection,
  HowItWorksSection,
  MobileAndPrivacyBento,
  TrustSection,
} from './landing';

export function LandingPage() {
  useEffect(() => {
    const id = window.setTimeout(() => {
      refreshScrollTriggerSafe();
    }, 120);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className="bg-showcase-bg text-showcase-textPrimary">
      <HeroSection />
      <BenefitGrid />
      <HowItWorksSection />
      <GuidanceAndCareBento />
      <MobileAndPrivacyBento />
      <TrustSection />
      <FinalCTASection />
    </div>
  );
}
