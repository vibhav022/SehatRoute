import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { DataBadge } from '../components/shared/DataBadge';
import { PhasePlaceholderCard } from '../components/shared/PhasePlaceholderCard';
import { useI18n } from '../i18n/I18nContext';
import { apiFetch } from '../lib/api';

function ServicesLoadedPill() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    apiFetch<{ services: unknown[] }>('/api/services')
      .then((res) => setCount(res.services.length))
      .catch(() => setCount(null));
  }, []);

  if (count === null) return null;

  return (
    <div className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-medium text-teal-900">
      <DataBadge variant="cghs" />
      <span>Services & Benchmarks Loaded: {count} verified procedures</span>
    </div>
  );
}

export function CopilotPage() {
  const { t } = useI18n();
  return (
    <div className="space-y-4">
      <ServicesLoadedPill />
      <PhasePlaceholderCard
        moduleName={t.nav.copilot}
        phaseTag="Phase 4 — P0"
        summary="Bilingual (EN/HI) voice-first and text AI Care Copilot that extracts intent, routes to verified care tiers, flags emergency red-flags for immediate 112 escalation, and builds actionable care plans."
        plannedFeatures={[
          'Voice & text input in English and Hindi',
          'PII-scrubbed Gemini orchestration',
          'Instant 112 red-flag emergency guardrails',
          'Structured Care Plan builder with cost estimates',
        ]}
      />
    </div>
  );
}

export function DiscoverPage() {
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session');
  const [confirmedBrief, setConfirmedBrief] = useState<{
    reportedConditionOrSymptom?: string;
    suggestedSpecialties?: string[];
    location?: { city?: string | null; area?: string | null };
  } | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    apiFetch<{ session: { confirmed_json: typeof confirmedBrief } }>(
      `/api/copilot/sessions/${sessionId}`
    )
      .then((res) => setConfirmedBrief(res.session.confirmed_json))
      .catch(() => setConfirmedBrief(null));
  }, [sessionId]);

  return (
    <div className="space-y-4">
      {confirmedBrief && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs text-teal-900">
          <strong>Confirmed Care Brief Loaded:</strong>{' '}
          {confirmedBrief.reportedConditionOrSymptom} •{' '}
          {(confirmedBrief.suggestedSpecialties ?? []).join(', ')}
          {confirmedBrief.location?.city ? ` • ${confirmedBrief.location.city}` : ''}
        </div>
      )}
      <PhasePlaceholderCard
        moduleName={t.nav.discover}
        phaseTag="Phase 2 — P0"
        summary="Search and filter verified hospitals, clinics, diagnostic labs, and NMC-registered doctors by city tier (X/Y/Z), specialty, PM-JAY/CGHS empanelment, and 24x7 emergency availability."
        plannedFeatures={[
          'ABDM HFR & NMC verification badges',
          'City Tier (X/Y/Z) & GPS/manual location sorting',
          'Empanelment filters (PM-JAY, CGHS, NABH)',
          'Direct links to facility profiles & cost ranges',
        ]}
      />
    </div>
  );
}

export function ProviderDetailPage() {
  const { id } = useParams();
  return (
    <PhasePlaceholderCard
      moduleName={`Facility & Doctor Profile (${id ?? 'preview'})`}
      phaseTag="Phase 2 — P0"
      summary="Detailed verified profile showing facility credentials, doctors, available services, transparent price observations, consultation slots, and verified-visit reviews."
      plannedFeatures={[
        'HFR ID, NABH, PM-JAY & CGHS status',
        'Doctor NMC registration & specialty evidence',
        'Service-level INR cost ranges with PriceTruthBadge',
        'Direct quotation & consultation booking triggers',
      ]}
    />
  );
}

export function CostsPage() {
  const { t } = useI18n();
  return (
    <div className="space-y-4">
      <ServicesLoadedPill />
      <PhasePlaceholderCard
        moduleName={t.nav.costs}
        phaseTag="Phase 3 — P0"
        summary="Compare treatment, diagnostic, and procedure cost ranges across facilities and CGHS/PM-JAY benchmarks, complete with source provenance, evidence levels, and direct quotation requests."
        plannedFeatures={[
          'Normalized procedure & test search',
          'Min / Expected / Max INR range comparisons',
          'PriceTruthBadge provenance on every row',
          'Direct hospital quotation request workflow',
        ]}
      />
    </div>
  );
}

export function DocumentsPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.documents}
      phaseTag="Phase 5 — P0"
      summary="BillXray itemized medical bill auditor and Prescription / Lab Report explainer. Detects potential overbilling, duplicate line items, or non-standard charges with human-confirmed OCR."
      plannedFeatures={[
        'Private encrypted-at-rest upload (never public)',
        'PII-scrubbed OCR extraction & user confirmation',
        'BillXray benchmark comparison & anomaly flags',
        'Plain-language EN/HI prescription & lab summary',
      ]}
    />
  );
}

export function AssistancePage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.assistance}
      phaseTag="Phase 6 — P1"
      summary="Guided eligibility matcher for Central & State government health schemes (Ayushman Bharat PM-JAY, CGHS, state schemes) and verified NGO financial/medicine assistance programmes."
      plannedFeatures={[
        'Rule-based scheme eligibility screener',
        'PM-JAY & state package coverage lookup',
        'Verified NGO assistance directory by state & disease',
        'Required document checklist & official links',
      ]}
    />
  );
}

export function ConsultsPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.consults}
      phaseTag="Phase 7 — P1"
      summary="Book in-person or teleconsultation slots with verified doctors, including clearly tagged free/pro-bono consultation offers, and track request statuses."
      plannedFeatures={[
        'In-person & teleconsult slot picker',
        'Free / pro-bono consultation offer filter',
        'Status tracking (pending, confirmed, completed)',
        'Unlocks verified-visit review eligibility',
      ]}
    />
  );
}

export function VaultPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.vault}
      phaseTag="Phase 5 — P1"
      summary="Private Health Vault for organizing bills, prescriptions, discharge summaries, and insurance cards with time-bound, revocable provider sharing."
      plannedFeatures={[
        'Categorized private document timeline',
        'Zero public URLs — authenticated stream access',
        'Time-bound, revocable doctor/facility sharing',
        'Full audit log of every document view',
      ]}
    />
  );
}

export function FamilyPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.family}
      phaseTag="Phase 7 — P1"
      summary="Manage dependent family member profiles, blood groups, emergency contacts, and shared care plans under one household account."
      plannedFeatures={[
        'Add & manage family member profiles',
        'Quick blood group & emergency contact cards',
        'Link care plans & documents to family members',
        'Caregiver coordination notes',
      ]}
    />
  );
}

export function BloodPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.blood}
      phaseTag="Phase 7 — P1"
      summary="Search verified blood bank stock records by city and blood group, and connect with consent-gated voluntary blood donors."
      plannedFeatures={[
        'City & blood group availability search',
        'Source-attributed blood bank stock timestamps',
        'Opt-in voluntary donor registry with DPDP consent',
        'Direct verified blood bank contact numbers',
      ]}
    />
  );
}

// Provider Portal Pages
export function ProviderOverviewPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.providerHome}
      phaseTag="Phase 2–3 — Provider Portal"
      summary="Command center for hospitals, clinics, and doctors to track verification status, published price observations, pending consultation requests, and patient quotation requests."
      plannedFeatures={[
        'Verification status & ABDM HFR / NMC checklist',
        'Pending patient quotation queue',
        'Upcoming consultation slots & requests',
        'Transparent pricing accuracy metrics',
      ]}
    />
  );
}

export function ProviderProfilePage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.providerProfile}
      phaseTag="Phase 2 — Provider Portal"
      summary="Manage facility details, ABDM HFR ID, NABH/PM-JAY/CGHS empanelment, and doctor NMC registration credentials for admin verification."
      plannedFeatures={[
        'Facility address, City Tier & GPS coordinates',
        'ABDM HFR & empanelment proof submission',
        'Doctor NMC registration & qualification editor',
        '24x7 emergency & contact verification',
      ]}
    />
  );
}

export function ProviderCatalogPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.providerCatalog}
      phaseTag="Phase 3 — Provider Portal"
      summary="Publish standardized services and transparent INR price ranges backed by published tariffs or direct quotation commitments."
      plannedFeatures={[
        'Map facility offerings to normalized services',
        'Submit min / expected / max INR price observations',
        'Attach source URL & applicability scope',
        'Track admin approval & outdated price alerts',
      ]}
    />
  );
}

export function ProviderConsultsPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.providerConsults}
      phaseTag="Phase 7 — Provider Portal"
      summary="Publish consultation slots (including optional free community offers) and confirm or complete incoming patient consultation requests."
      plannedFeatures={[
        'Create in-person & teleconsult time slots',
        'Toggle free / pro-bono consultation offers',
        'Confirm, complete, or reschedule requests',
        'View consent-shared patient vault documents',
      ]}
    />
  );
}

export function ProviderQuotesPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.providerQuotes}
      phaseTag="Phase 3 — Provider Portal"
      summary="Respond to patient quotation requests with itemized INR ranges, inclusions, and validity dates."
      plannedFeatures={[
        'Incoming patient procedure quote requests',
        'Structured min/max INR quote response form',
        'Inclusions summary & validity date',
        'Automatically feeds high-evidence price provenance',
      ]}
    />
  );
}

// Admin Portal Pages
export function AdminOverviewPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.adminHome}
      phaseTag="Phase 8 — Admin Portal"
      summary="Platform governance dashboard summarizing pending facility/doctor verifications, flagged price observations, scheme updates, review moderation, and recent audit logs."
      plannedFeatures={[
        'Verification queue counts & SLA indicators',
        'Price-truth moderation & staleness alerts',
        'Scheme & NGO freshness monitoring',
        'Security & DPDP audit log summary',
      ]}
      showNonDiagnostic={false}
    />
  );
}

export function AdminFacilitiesPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.adminFacilities}
      phaseTag="Phase 2 / 8 — Admin Portal"
      summary="Review and approve or flag facility ABDM HFR IDs, empanelment claims, and doctor NMC registration numbers before they appear as verified."
      plannedFeatures={[
        'Approve / Flag / Reject facility submissions',
        'Verify doctor registration_no & state council',
        'Audit-logged status transitions',
        'Evidence & note tracking for verifiers',
      ]}
      showNonDiagnostic={false}
    />
  );
}

export function AdminPricesPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.adminPrices}
      phaseTag="Phase 3 / 8 — Admin Portal"
      summary="Moderate submitted price observations, validate source URLs and evidence levels, and mark stale pricing as outdated."
      plannedFeatures={[
        'Approve / Reject / Mark Outdated workflows',
        'Verify source_type & applicability_scope',
        'Compare against CGHS & PM-JAY benchmarks',
        'Bulk staleness review by checked_date',
      ]}
      showNonDiagnostic={false}
    />
  );
}

export function AdminAssistancePage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.adminAssistance}
      phaseTag="Phase 6 / 8 — Admin Portal"
      summary="Maintain central/state government health schemes and verified NGO assistance programmes with last-checked dates."
      plannedFeatures={[
        'Create & update scheme eligibility rules',
        'Verify NGO contact details & coverage states',
        'Flag outdated scheme circulars',
        'Official URL validation',
      ]}
      showNonDiagnostic={false}
    />
  );
}

export function AdminBloodReviewsPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.adminBloodReviews}
      phaseTag="Phase 7–8 — Admin Portal"
      summary="Moderate patient reviews (ensuring verified-visit integrity) and verify blood bank inventory records."
      plannedFeatures={[
        'Approve / Reject review moderation queue',
        'Verify consultation_request_id for verified visits',
        'Update & verify blood bank stock sources',
        'Abuse & spam flagging',
      ]}
      showNonDiagnostic={false}
    />
  );
}

export function AdminAuditPage() {
  const { t } = useI18n();
  return (
    <PhasePlaceholderCard
      moduleName={t.nav.adminAudit}
      phaseTag="Phase 1 / 8 — Admin Portal"
      summary="Immutable audit log viewer tracking authentication events, document accesses, consent changes, and admin moderation actions."
      plannedFeatures={[
        'Filter by actor, action, resource_type & date',
        'Track private vault document access events',
        'Consent grant & revocation trail',
        'Exportable compliance summary',
      ]}
      showNonDiagnostic={false}
    />
  );
}
