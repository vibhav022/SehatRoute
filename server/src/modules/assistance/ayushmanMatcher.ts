import { z } from 'zod';

export const AyushmanMatchInputSchema = z.object({
  age: z.coerce.number().int().min(0).max(120),
  state: z.string().trim().min(1).max(80).default('Madhya Pradesh'),
  careType: z.enum([
    'inpatient_surgery',
    'daycare',
    'opd_consult',
    'routine_labs',
    'chronic_meds',
    'critical_illness',
  ]),
  familyAlreadyOnPmjay: z.boolean().default(false),
  spouseOrOther70Plus: z.boolean().default(false),
  existingCover: z
    .enum(['none', 'private_insurance', 'esic', 'cghs', 'echs', 'capf', 'state_govt_employee'])
    .default('none'),
  welfareCategory: z
    .enum([
      'none_or_unsure',
      'secc_ration',
      'mp_samagra',
      'mp_sambal',
      'mp_construction_worker',
      'below_poverty_line',
    ])
    .default('none_or_unsure'),
  facilityTypePreference: z.enum(['any', 'government', 'private']).default('any'),
  aadhaarHasYearOnlyDob: z.boolean().default(false),
});

export type AyushmanMatchInput = z.infer<typeof AyushmanMatchInputSchema>;

export interface MatchedPathwayCard {
  schemeCode: string;
  name: string;
  coverFormulaSummary: string;
  appliesToSelectedCareType: boolean;
  status: 'likely_applicable' | 'conditional_choice' | 'excluded_care_type' | 'verify_eligibility';
  warnings: string[];
  documentsChecklist: string[];
  nextSteps: string[];
  officialUrl: string;
  helpline: string;
}

export interface AyushmanMatchResult {
  headlineStatus:
    | 'strong_potential_route'
    | 'scheme_check_recommended'
    | 'not_covered_for_care_type'
    | 'official_check_required';
  notGuaranteedDisclaimer: string;
  matchedPathways: MatchedPathwayCard[];
}

const EXCLUDED_OPD_TYPES = new Set(['opd_consult', 'routine_labs', 'chronic_meds']);

export function runAyushmanMatcher(input: AyushmanMatchInput): AyushmanMatchResult {
  const pathways: MatchedPathwayCard[] = [];
  const isOutpatientExcluded = EXCLUDED_OPD_TYPES.has(input.careType);

  // 1. Ayushman Vay Vandana (70+)
  if (input.age >= 70) {
    let coverFormulaSummary =
      'Up to ₹5,00,000/year cashless hospitalisation cover (shared if another 70+ member joins later).';
    if (input.familyAlreadyOnPmjay) {
      coverFormulaSummary =
        'Separate exclusive ₹5,00,000/year top-up for eligible 70+ member(s) — NOT shared with family members under 70.';
    } else if (input.spouseOrOther70Plus) {
      coverFormulaSummary = 'Shared ₹5,00,000/year family floater across eligible 70+ members.';
    }

    const warnings: string[] = [];
    let status: MatchedPathwayCard['status'] = 'likely_applicable';

    if (isOutpatientExcluded) {
      status = 'excluded_care_type';
      warnings.push(
        'Standalone OPD, routine labs, and monthly medicines are NOT covered unless tied to an approved inpatient admission (3 days pre-hospitalisation / 15 days post-hospitalisation).'
      );
    }

    if (['cghs', 'echs', 'capf'].includes(input.existingCover)) {
      if (!isOutpatientExcluded) status = 'conditional_choice';
      warnings.push(
        'ONE-TIME IRREVERSIBLE CHOICE: Switching permanently forfeits existing CGHS/ECHS/CAPF benefits including OPD visits, chronic medicines, and higher ward entitlements. Compare carefully before switching at any hospital desk.'
      );
    } else if (['private_insurance', 'esic'].includes(input.existingCover)) {
      warnings.push(
        'Compatible! You may hold Ayushman Vay Vandana alongside private insurance or ESIC, though duplicate billing for the same admission is not allowed.'
      );
    }

    if (input.aadhaarHasYearOnlyDob) {
      warnings.push(
        'Birth-year-only Aadhaar is counted from Jan 1 — verify exact DOB/age status before e-KYC.'
      );
    }

    pathways.push({
      schemeCode: 'ab_pmjay_vay_vandana_70',
      name: 'Ayushman Vay Vandana Card (70+)',
      coverFormulaSummary,
      appliesToSelectedCareType: !isOutpatientExcluded,
      status,
      warnings,
      documentsChecklist: [
        'Aadhaar Card showing age 70+ (e-KYC OTP)',
        'Existing PM-JAY Family ID (if linking for separate ₹5L top-up)',
      ],
      nextSteps: [
        'Verify & complete e-KYC at beneficiary.nha.gov.in or Ayushman App.',
        'At a PM-JAY empanelled hospital, visit the Pradhan Mantri Arogya Mitra (PMAM) desk before admission.',
      ],
      officialUrl: 'https://beneficiary.nha.gov.in',
      helpline: '14555 (missed call: 1800-110-770)',
    });
  }

  // 2. Ayushman Bharat Niramayam (Madhya Pradesh)
  const isMpEligibleCategory =
    input.state.toLowerCase() === 'madhya pradesh' &&
    ['secc_ration', 'mp_samagra', 'mp_sambal', 'mp_construction_worker'].includes(
      input.welfareCategory
    );

  if (isMpEligibleCategory) {
    const warnings: string[] = [];
    let status: MatchedPathwayCard['status'] = 'likely_applicable';

    if (isOutpatientExcluded) {
      status = 'excluded_care_type';
      warnings.push(
        'Standalone OPD, routine labs, and monthly medicines are NOT covered unless tied to an approved inpatient admission (3 days pre / 15 days post).'
      );
    }
    if (input.welfareCategory === 'mp_construction_worker') {
      warnings.push(
        'MP Registered Construction Workers must have an active annual card renewal to retain Niramayam eligibility.'
      );
    }

    pathways.push({
      schemeCode: 'mp_ayushman_niramayam',
      name: 'Ayushman Bharat Niramayam (Madhya Pradesh)',
      coverFormulaSummary:
        'Up to ₹5,00,000/family/year cashless secondary & tertiary inpatient cover across MP empanelled hospitals.',
      appliesToSelectedCareType: !isOutpatientExcluded,
      status,
      warnings,
      documentsChecklist: [
        'Aadhaar Card',
        'Samagra Family / Member ID',
        ...(input.welfareCategory === 'mp_sambal' ? ['Sambal 2.0 Registration Card'] : []),
        ...(input.welfareCategory === 'mp_construction_worker'
          ? ['MP Building & Other Construction Workers Card (active annual renewal)']
          : []),
      ],
      nextSteps: [
        'Verify family name on ayushmanbharat.mp.gov.in or beneficiary.nha.gov.in.',
        'Confirm package availability at the hospital PMAM desk prior to admission.',
      ],
      officialUrl: 'https://ayushmanbharat.mp.gov.in',
      helpline: '1800-233-2085 (MP) / 14555',
    });
  } else if (input.age < 70) {
    // 3. General AB PM-JAY check for <70
    const warnings: string[] = [];
    let status: MatchedPathwayCard['status'] =
      input.welfareCategory === 'secc_ration' ? 'likely_applicable' : 'verify_eligibility';

    if (isOutpatientExcluded) {
      status = 'excluded_care_type';
      warnings.push(
        'Standalone OPD, routine labs, and monthly medicines are NOT covered unless tied to an approved inpatient admission (3 days pre / 15 days post).'
      );
    }

    pathways.push({
      schemeCode: 'ab_pmjay_national',
      name: 'Ayushman Bharat PM-JAY',
      coverFormulaSummary:
        '₹5,00,000/family/year cashless inpatient & listed day-care cover for SECC / eligible state-listed families.',
      appliesToSelectedCareType: !isOutpatientExcluded,
      status,
      warnings,
      documentsChecklist: ['Aadhaar Card', 'Ration Card / SECC / State Eligibility ID'],
      nextSteps: [
        'Check family entitlement using Aadhaar/Ration Card on beneficiary.nha.gov.in.',
      ],
      officialUrl: 'https://beneficiary.nha.gov.in',
      helpline: '14555',
    });
  }

  // 4. Critical Illness / BPL Relief Funds (RAN, HMDG, PMNRF)
  if (input.careType === 'critical_illness' || input.welfareCategory === 'below_poverty_line') {
    const ranWarnings: string[] = [];
    if (input.facilityTypePreference === 'private') {
      ranWarnings.push(
        'Government hospitals ONLY: Rashtriya Arogya Nidhi (RAN) and HMDG do NOT cover private hospitals.'
      );
    }
    if (input.existingCover === 'state_govt_employee' || input.existingCover === 'cghs') {
      ranWarnings.push('Government employees are excluded from RAN.');
    }

    pathways.push({
      schemeCode: 'ran_umbrella',
      name: 'Rashtriya Arogya Nidhi (RAN) & HMDG',
      coverFormulaSummary:
        'RAN: up to ₹15,00,000 one-time grant (BPL, Govt Super-Specialty Hospitals ONLY). HMDG: up to ₹1,25,000 (Govt Hospitals ONLY).',
      appliesToSelectedCareType: !isOutpatientExcluded,
      status: 'verify_eligibility',
      warnings: ranWarnings,
      documentsChecklist: [
        'BPL / Annual Family Income Certificate',
        'Treatment cost estimate countersigned by Medical Superintendent (Govt Hospital)',
      ],
      nextSteps: [
        'Contact the Medical Social Worker / Medical Superintendent at a Government Super-Specialty Hospital.',
        'On mohfw-dohfw.gov.in: Offerings → Programmes → Poor Patients Financial Support.',
      ],
      officialUrl: 'https://www.mohfw-dohfw.gov.in/',
      helpline: 'Govt Hospital Medical Superintendent Office',
    });

    pathways.push({
      schemeCode: 'pmnrf_medical',
      name: "Prime Minister's National Relief Fund (PMNRF)",
      coverFormulaSummary:
        'Discretionary partial financial aid for major illnesses (heart surgery, kidney transplant, cancer).',
      appliesToSelectedCareType: !isOutpatientExcluded,
      status: 'verify_eligibility',
      warnings: ['Discretionary partial aid — not a guaranteed full-cost reimbursement.'],
      documentsChecklist: ['PMNRF Application', 'Hospital Cost Estimate', 'Income Certificate'],
      nextSteps: ['Check current application instructions at pmindia.gov.in/en/pms-funds/.'],
      officialUrl: 'https://www.pmindia.gov.in/en/pms-funds/',
      helpline: 'Official PMO Portal',
    });
  }

  let headlineStatus: AyushmanMatchResult['headlineStatus'] = 'scheme_check_recommended';
  if (isOutpatientExcluded && pathways.every((p) => p.status === 'excluded_care_type')) {
    headlineStatus = 'not_covered_for_care_type';
  } else if (pathways.some((p) => p.status === 'likely_applicable')) {
    headlineStatus = 'strong_potential_route';
  } else if (pathways.some((p) => p.status === 'verify_eligibility')) {
    headlineStatus = 'official_check_required';
  }

  return {
    headlineStatus,
    notGuaranteedDisclaimer:
      "Guidance only — SehatRoute never approves or guarantees scheme eligibility. Always verify on official government portals or at the hospital's Pradhan Mantri Arogya Mitra desk.",
    matchedPathways: pathways,
  };
}
