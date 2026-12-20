import type { PoolClient } from 'pg';
import { pool } from '../config/db';

interface SchemeSeed {
  code: string;
  name: string;
  nameHi: string;
  jurisdiction: 'central' | 'state';
  stateName: string | null;
  category: 'health_cover' | 'critical_illness_grant' | 'relief_fund';
  maxCoverInr: number | null;
  coverScopeSummary: string;
  coverScopeSummaryHi: string;
  opdCovered: boolean;
  eligibilityRules: Record<string, unknown>;
  exclusions: string[];
  documentsRequired: string[];
  officialUrl: string;
  helpline: string;
  sourceLabel: string;
}

const VERIFIED_SCHEMES: SchemeSeed[] = [
  {
    code: 'ab_pmjay_vay_vandana_70',
    name: 'Ayushman Vay Vandana Card (70+)',
    nameHi: 'आयुष्मान वय वंदना कार्ड (70+ वर्ष)',
    jurisdiction: 'central',
    stateName: null,
    category: 'health_cover',
    maxCoverInr: 500000,
    coverScopeSummary:
      'Universal ₹5,00,000/year cashless inpatient cover for senior citizens aged 70+ irrespective of income or ration card. Shared ₹5L floater for newly enrolled 70+ household, or separate exclusive ₹5L top-up if family is already on PM-JAY. Compatible with private insurance/ESIC (no duplicate claim); CGHS/ECHS/CAPF requires an irreversible one-time choice. Covers 3 days pre-hospitalisation and 15 days post-hospitalisation tied to admission.',
    coverScopeSummaryHi:
      '70+ वरिष्ठ नागरिकों के लिए आय या राशन कार्ड की परवाह किए बिना ₹5,00,000/वर्ष का कैशलेस भर्ती कवर। यदि परिवार पहले से PM-JAY में है तो अलग ₹5L टॉप-अप; अन्यथा 70+ सदस्यों के बीच साझा ₹5L फ्लोटर। CGHS/ECHS/CAPF के साथ अपरिवर्तनीय एक-बार का विकल्प आवश्यक।',
    opdCovered: false,
    eligibilityRules: { minAge: 70, incomeCap: null, rationCardRequired: false },
    exclusions: [
      'Standalone OPD consultations',
      'Routine outpatient labs not tied to inpatient admission',
      'Regular monthly chronic medicines outside 15-day post-hospitalisation window',
    ],
    documentsRequired: [
      'Aadhaar Card with Date of Birth (birth-year-only Aadhaar counted from Jan 1)',
      'Active mobile number for e-KYC OTP',
    ],
    officialUrl: 'https://beneficiary.nha.gov.in',
    helpline: '14555 (missed call: 1800-110-770)',
    sourceLabel: 'National Health Authority (NHA) — Ayushman Vay Vandana Guidelines',
  },
  {
    code: 'ab_pmjay_national',
    name: 'Ayushman Bharat PM-JAY',
    nameHi: 'आयुष्मान भारत प्रधानमंत्री जन आरोग्य योजना (PM-JAY)',
    jurisdiction: 'central',
    stateName: null,
    category: 'health_cover',
    maxCoverInr: 500000,
    coverScopeSummary:
      'Entitlement-based ₹5,00,000/family/year cashless cover for SECC / eligible state-listed families covering secondary & tertiary inpatient hospitalisation and listed day-care procedures. Always verify entitlement on the official NHA portal.',
    coverScopeSummaryHi:
      'SECC और राज्य-सूचीबद्ध पात्र परिवारों के लिए ₹5,00,000/परिवार/वर्ष कैशलेस द्वितीयक एवं तृतीयक भर्ती उपचार कवर। आधिकारिक पोर्टल पर पात्रता अवश्य जांचें।',
    opdCovered: false,
    eligibilityRules: { entitlementBased: true, seccOrStateList: true },
    exclusions: ['Standalone OPD visits', 'Routine outpatient diagnostics'],
    documentsRequired: ['Aadhaar Card', 'Ration Card / PM-JAY Family ID / State Eligibility ID'],
    officialUrl: 'https://beneficiary.nha.gov.in',
    helpline: '14555',
    sourceLabel: 'National Health Authority (NHA) — AB PM-JAY',
  },
  {
    code: 'mp_ayushman_niramayam',
    name: 'Ayushman Bharat Niramayam (Madhya Pradesh)',
    nameHi: 'आयुष्मान भारत निरामयम (मध्य प्रदेश)',
    jurisdiction: 'state',
    stateName: 'Madhya Pradesh',
    category: 'health_cover',
    maxCoverInr: 500000,
    coverScopeSummary:
      'Madhya Pradesh implementation of PM-JAY providing ₹5,00,000/family/year cashless hospitalisation cover for SECC families, Samagra beneficiaries, Sambal-registered unorganised workers, and MP registered construction workers (requires annual renewal).',
    coverScopeSummaryHi:
      'मध्य प्रदेश के SECC परिवारों, समग्र लाभार्थियों, संबल पंजीकृत असंगठित श्रमिकों और पंजीकृत निर्माण श्रमिकों (वार्षिक नवीनीकरण आवश्यक) के लिए ₹5,00,000/परिवार/वर्ष कैशलेस उपचार।',
    opdCovered: false,
    eligibilityRules: {
      state: 'Madhya Pradesh',
      groups: ['SECC', 'Samagra', 'Sambal', 'MP Construction Workers (annual renewal)'],
    },
    exclusions: ['Standalone OPD consultations', 'Non-admission routine medicines'],
    documentsRequired: [
      'Aadhaar Card',
      'Samagra ID',
      'Sambal Card or MP Building & Other Construction Workers Card (with active annual renewal)',
    ],
    officialUrl: 'https://ayushmanbharat.mp.gov.in',
    helpline: '1800-233-2085 (MP) / 14555 (National)',
    sourceLabel: 'State Health Agency Madhya Pradesh — Niramayam',
  },
  {
    code: 'ran_umbrella',
    name: 'Rashtriya Arogya Nidhi (RAN)',
    nameHi: 'राष्ट्रीय आरोग्य निधि (RAN)',
    jurisdiction: 'central',
    stateName: null,
    category: 'critical_illness_grant',
    maxCoverInr: 1500000,
    coverScopeSummary:
      'One-time financial assistance up to ₹15,00,000 for patients below the threshold poverty line suffering from major life-threatening diseases. Government super-specialty hospitals/institutes ONLY — private hospitals are NOT eligible. Excludes government employees and already-incurred bills. Navigate: Offerings → Programmes → Poor Patients Financial Support.',
    coverScopeSummaryHi:
      'गरीबी रेखा से नीचे के रोगियों के लिए गंभीर बीमारियों हेतु ₹15,00,000 तक की एकमुश्त सहायता। केवल सरकारी सुपर-स्पेशलिटी अस्पतालों में मान्य — निजी अस्पताल पात्र नहीं।',
    opdCovered: false,
    eligibilityRules: { govtHospitalsOnly: true, bplRequired: true, excludesGovtEmployees: true },
    exclusions: ['Private hospitals', 'Government employees', 'Already-incurred / reimbursed bills'],
    documentsRequired: [
      'BPL / Income Certificate',
      'Treatment cost estimate countersigned by Medical Superintendent of Govt Super-Specialty Hospital',
      'Aadhaar / Identity Proof',
    ],
    officialUrl: 'https://www.mohfw-dohfw.gov.in/',
    helpline: 'MoHFW Portal / Hospital Medical Social Worker',
    sourceLabel: 'Ministry of Health & Family Welfare (MoHFW)',
  },
  {
    code: 'hmdg_grant',
    name: "Health Minister's Discretionary Grant (HMDG)",
    nameHi: 'स्वास्थ्य मंत्री विवेकाधीन अनुदान (HMDG)',
    jurisdiction: 'central',
    stateName: null,
    category: 'critical_illness_grant',
    maxCoverInr: 125000,
    coverScopeSummary:
      'Financial grant up to ₹1,25,000 for poor patients undergoing treatment in government hospitals only. Offline application must be countersigned by the Medical Superintendent. Verify current annual family income threshold and slab on the official myScheme / MoHFW page.',
    coverScopeSummaryHi:
      'केवल सरकारी अस्पतालों में उपचार हेतु गरीब रोगियों को ₹1,25,000 तक का अनुदान। आवेदन पर चिकित्सा अधीक्षक के प्रतिहस्ताक्षर आवश्यक।',
    opdCovered: false,
    eligibilityRules: { govtHospitalsOnly: true, offlineApplication: true },
    exclusions: ['Private hospitals', 'Already-paid bills'],
    documentsRequired: [
      'Application form countersigned by Medical Superintendent (Govt Hospital)',
      'Annual Family Income Certificate',
      'Estimated cost & medical summary',
    ],
    officialUrl: 'https://www.myscheme.gov.in/schemes/hmdg',
    helpline: 'Hospital Medical Superintendent Office',
    sourceLabel: 'myScheme / MoHFW HMDG Guidelines',
  },
  {
    code: 'pmnrf_medical',
    name: "Prime Minister's National Relief Fund (PMNRF)",
    nameHi: 'प्रधानमंत्री राष्ट्रीय राहत कोष (PMNRF)',
    jurisdiction: 'central',
    stateName: null,
    category: 'relief_fund',
    maxCoverInr: null,
    coverScopeSummary:
      'Funded by voluntary public contributions; provides partial discretionary aid for major illnesses such as heart surgery, kidney transplant, and cancer treatment. Verify the latest application process on the official PMO portal.',
    coverScopeSummaryHi:
      'स्वैच्छिक जन-सहयोग से संचालित; हृदय शल्य चिकित्सा, किडनी ट्रांसप्लांट और कैंसर जैसी गंभीर बीमारियों के लिए आंशिक विवेकाधीन सहायता।',
    opdCovered: false,
    eligibilityRules: { discretionaryAid: true },
    exclusions: ['Routine OPD care', 'Full reimbursement guarantee'],
    documentsRequired: [
      'Application addressed to PMO / PMNRF',
      'Hospital estimate & medical certificate',
      'Income & identity documents',
    ],
    officialUrl: 'https://www.pmindia.gov.in/en/pms-funds/',
    helpline: 'Official PMO PMNRF Portal',
    sourceLabel: 'Prime Minister’s Office (PMO)',
  },
];

export async function seedPhase6(client: PoolClient): Promise<void> {
  // 1. Seed 6 verified government schemes
  for (const s of VERIFIED_SCHEMES) {
    await client.query(
      `INSERT INTO schemes
        (code, name, name_hi, level, jurisdiction, state_name, category, summary,
         cover_scope_summary, cover_scope_summary_hi, coverage_limit_inr, max_cover_inr,
         opd_covered, eligibility_criteria_json, eligibility_rules_json, exclusions_json,
         documents_required_json, official_url, helpline, source_label, verification_status, last_checked_date)
       VALUES ($1, $2, $3, $4, $4, $5, $6, $7, $7, $8, $9, $9, $10, $11::jsonb, $11::jsonb,
               $12::jsonb, $13::jsonb, $14, $15, $16, 'verified', '2026-12-20')
       ON CONFLICT (code) WHERE code IS NOT NULL DO UPDATE SET
         name = EXCLUDED.name,
         name_hi = EXCLUDED.name_hi,
         cover_scope_summary = EXCLUDED.cover_scope_summary,
         cover_scope_summary_hi = EXCLUDED.cover_scope_summary_hi,
         max_cover_inr = EXCLUDED.max_cover_inr,
         official_url = EXCLUDED.official_url,
         helpline = EXCLUDED.helpline,
         last_checked_date = EXCLUDED.last_checked_date`,
      [
        s.code,
        s.name,
        s.nameHi,
        s.jurisdiction,
        s.stateName,
        s.category,
        s.coverScopeSummary,
        s.coverScopeSummaryHi,
        s.maxCoverInr,
        s.opdCovered,
        JSON.stringify(s.eligibilityRules),
        JSON.stringify(s.exclusions),
        JSON.stringify(s.documentsRequired),
        s.officialUrl,
        s.helpline,
        s.sourceLabel,
      ]
    );
  }

  // 2. Seed 2 clearly synthetic NGO placeholder records (idempotent by org_name)
  const demoNgos = [
    {
      orgName: 'Demo Surgical Aid Foundation — Indore (Sample Pending Verification)',
      programmeName: 'Demo Surgical Financial Support (Sample)',
      assistanceType: 'financial_aid',
      conditionsSupported: 'Major surgeries, cardiac & orthopaedic procedures',
      eligibilityConditions: 'Pending admin verification of income & hospital estimate criteria',
      status: 'pending',
      lastConfirmedAt: null,
      notes: 'Synthetic demo placeholder awaiting admin verification — no real charity contact.',
    },
    {
      orgName: 'Demo Diagnostics Help Trust — Indore (Sample Verification Expired)',
      programmeName: 'Demo Diagnostic Subsidy (Sample)',
      assistanceType: 'diagnostics_support',
      conditionsSupported: 'Imaging & pathology diagnostics',
      eligibilityConditions: 'Previously checked — requires admin refresh confirmation',
      status: 'needs_refresh',
      lastConfirmedAt: '2025-01-15T00:00:00Z',
      notes: 'Synthetic demo placeholder marked needs_refresh to demonstrate moderation workflow.',
    },
  ];

  for (const n of demoNgos) {
    const existing = await client.query(
      'SELECT id FROM ngo_programmes WHERE org_name = $1 LIMIT 1',
      [n.orgName]
    );
    if (!existing.rowCount) {
      await client.query(
        `INSERT INTO ngo_programmes
          (organization_name, org_name, programme_name, is_demo_synthetic, city, state_name,
           support_type, assistance_type, conditions_supported, eligibility_conditions,
           documents_required_json, contact_info, official_url, verification_status,
           last_confirmed_at, notes)
         VALUES ($1, $1, $2, TRUE, 'Indore', 'Madhya Pradesh', $3, $3, $4, $5,
                 '["Aadhaar Card", "Hospital Estimate", "Income Proof"]'::jsonb,
                 'Pending verification — no live phone listed', NULL, $6, $7, $8)`,
        [
          n.orgName,
          n.programmeName,
          n.assistanceType,
          n.conditionsSupported,
          n.eligibilityConditions,
          n.status,
          n.lastConfirmedAt,
          n.notes,
        ]
      );
    }
  }
}

if (require.main === module) {
  (async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await seedPhase6(client);
      await client.query('COMMIT');
      console.log('[seed:phase6] Seeded 6 verified schemes + 2 synthetic NGO placeholders.');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
      await pool.end();
    }
  })().catch((err) => {
    console.error('[seed:phase6] Failed:', err);
    process.exit(1);
  });
}
