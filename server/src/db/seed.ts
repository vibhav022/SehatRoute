import { pool } from '../config/db';
import { hashPassword } from '../utils/password';
import { seedPhase6 } from './seedPhase6';
import { seedPhase7 } from './seedPhase7';
import { seedPhase8 } from './seedPhase8';
import { seedRealIndoreHospitals } from './seedRealIndoreHospitals';

interface ServiceSeed {
  code: string;
  cghsCode: string | null;
  standardName: string;
  standardNameHi: string;
  synonyms: string[];
  category: 'consultation' | 'lab' | 'imaging' | 'procedure' | 'surgery' | 'daycare';
  specialty: string;
  wardAdjusts: boolean;
  superSpecialtyApplies: boolean;
  stayDaysCap: number | null;
  cghsBaseInr: number;
}

const SERVICES: ServiceSeed[] = [
  {
    code: 'SRV_CN001',
    cghsCode: 'CN001',
    standardName: 'Consultation OPD',
    standardNameHi: 'ओपीडी परामर्श (OPD Consultation)',
    synonyms: ['opd visit', 'doctor consultation', 'general physician', 'parichay'],
    category: 'consultation',
    specialty: 'General Medicine',
    wardAdjusts: false,
    superSpecialtyApplies: false,
    stayDaysCap: null,
    cghsBaseInr: 350,
  },
  {
    code: 'SRV_CN002',
    cghsCode: 'CN002',
    standardName: 'Consultation for Inpatients',
    standardNameHi: 'भर्ती रोगी परामर्श (Inpatient Consultation)',
    synonyms: ['ipd consultation', 'ward doctor visit', 'inpatient round'],
    category: 'consultation',
    specialty: 'General Medicine',
    wardAdjusts: false,
    superSpecialtyApplies: false,
    stayDaysCap: null,
    cghsBaseInr: 350,
  },
  {
    code: 'SRV_CN003',
    cghsCode: 'CN003',
    standardName: 'Consultation OPD – Super Speciality / Psychiatry',
    standardNameHi: 'सुपर स्पेशलिटी / मनोरोग ओपीडी परामर्श',
    synonyms: ['specialist consultation', 'cardiology opd', 'psychiatry opd', 'neurology opd'],
    category: 'consultation',
    specialty: 'Super Speciality',
    wardAdjusts: false,
    superSpecialtyApplies: true,
    stayDaysCap: null,
    cghsBaseInr: 700,
  },
  {
    code: 'SRV_LB001',
    cghsCode: 'LB001',
    standardName: 'Urine Routine & Microscopy',
    standardNameHi: 'यूरिन रूटीन एवं माइक्रोस्कोपी जांच',
    synonyms: ['urine test', 'urine r/m', 'urinalysis', 'peshab ki janch'],
    category: 'lab',
    specialty: 'Pathology',
    wardAdjusts: false,
    superSpecialtyApplies: false,
    stayDaysCap: null,
    cghsBaseInr: 100,
  },
  {
    code: 'SRV_LB010',
    cghsCode: 'LB010',
    standardName: 'ESR (Erythrocyte Sedimentation Rate)',
    standardNameHi: 'ईएसआर (ESR) रक्त जांच',
    synonyms: ['esr blood test', 'sedimentation rate', 'inflammation marker'],
    category: 'lab',
    specialty: 'Pathology',
    wardAdjusts: false,
    superSpecialtyApplies: false,
    stayDaysCap: null,
    cghsBaseInr: 100,
  },
  {
    code: 'SRV_LB012',
    cghsCode: 'LB012',
    standardName: 'Complete Haemogram / CBC',
    standardNameHi: 'कम्प्लीट हीमोग्राम / सीबीसी (CBC)',
    synonyms: ['cbc', 'complete blood count', 'haemogram', 'khoon ki janch'],
    category: 'lab',
    specialty: 'Pathology',
    wardAdjusts: false,
    superSpecialtyApplies: false,
    stayDaysCap: null,
    cghsBaseInr: 300,
  },
  {
    code: 'SRV_LB024',
    cghsCode: 'LB024',
    standardName: 'Bone Marrow Smear & Cytochemistry',
    standardNameHi: 'बोन मैरो स्मीयर एवं साइटोकेमिस्ट्री',
    synonyms: ['bone marrow test', 'bone marrow biopsy', 'cytochemistry'],
    category: 'lab',
    specialty: 'Hematology',
    wardAdjusts: false,
    superSpecialtyApplies: false,
    stayDaysCap: null,
    cghsBaseInr: 12000,
  },
  {
    code: 'SRV_LB100',
    cghsCode: 'LB100',
    standardName: 'Triglycerides',
    standardNameHi: 'ट्राइग्लिसराइड्स जांच',
    synonyms: ['tg test', 'lipid triglycerides', 'cholesterol triglycerides'],
    category: 'lab',
    specialty: 'Pathology',
    wardAdjusts: false,
    superSpecialtyApplies: false,
    stayDaysCap: null,
    cghsBaseInr: 150,
  },
  {
    code: 'SRV_LB101',
    cghsCode: 'LB101',
    standardName: 'Glucose Tolerance Test (GTT)',
    standardNameHi: 'ग्लूकोज़ टॉलरेंस टेस्ट (GTT)',
    synonyms: ['ogtt', 'sugar tolerance test', 'pregnancy sugar test'],
    category: 'lab',
    specialty: 'Pathology',
    wardAdjusts: false,
    superSpecialtyApplies: false,
    stayDaysCap: null,
    cghsBaseInr: 300,
  },
  {
    code: 'SRV_LB102',
    cghsCode: 'LB102',
    standardName: 'Triple Marker Test',
    standardNameHi: 'ट्रिपल मार्कर टेस्ट (गर्भावस्था जांच)',
    synonyms: ['triple screen', 'prenatal screening', 'pregnancy marker'],
    category: 'lab',
    specialty: 'Obstetrics',
    wardAdjusts: false,
    superSpecialtyApplies: false,
    stayDaysCap: null,
    cghsBaseInr: 1500,
  },
  {
    code: 'SRV_RI027',
    cghsCode: 'RI027',
    standardName: 'Fibroscan Liver',
    standardNameHi: 'फाइब्रोस्कैन लिवर जांच',
    synonyms: ['liver elastography', 'fibroscan', 'fatty liver scan'],
    category: 'imaging',
    specialty: 'Gastroenterology',
    wardAdjusts: false,
    superSpecialtyApplies: false,
    stayDaysCap: null,
    cghsBaseInr: 1150,
  },
  {
    code: 'SRV_USG_ABDOMEN',
    cghsCode: null,
    standardName: 'USG Whole Abdomen (incl. Pelvis & Post-Void)',
    standardNameHi: 'संपूर्ण पेट का अल्ट्रासाउंड (USG Whole Abdomen)',
    synonyms: ['ultrasound abdomen', 'sonography', 'pet ka ultrasound', 'usg pelvis'],
    category: 'imaging',
    specialty: 'Radiology',
    wardAdjusts: false,
    superSpecialtyApplies: false,
    stayDaysCap: null,
    cghsBaseInr: 800,
  },
  {
    code: 'SRV_PHACO_IOL',
    cghsCode: null,
    standardName: 'Phaco with Foldable IOL',
    standardNameHi: 'फेको मोतियाबिंद सर्जरी (फोल्डेबल लेंस सहित)',
    synonyms: ['cataract surgery', 'motiyabind operation', 'phacoemulsification', 'iol'],
    category: 'daycare',
    specialty: 'Ophthalmology',
    wardAdjusts: false,
    superSpecialtyApplies: false,
    stayDaysCap: null,
    cghsBaseInr: 17000,
  },
  {
    code: 'SRV_NORMAL_DELIVERY',
    cghsCode: null,
    standardName: 'Normal Delivery (with/without Episiotomy)',
    standardNameHi: 'सामान्य प्रसव (Normal Delivery)',
    synonyms: ['vaginal delivery', 'normal prasav', 'maternity delivery'],
    category: 'procedure',
    specialty: 'Obstetrics',
    wardAdjusts: true,
    superSpecialtyApplies: false,
    stayDaysCap: 3,
    cghsBaseInr: 35000,
  },
  {
    code: 'SRV_LAP_CHOLE',
    cghsCode: null,
    standardName: 'Laparoscopic Cholecystectomy',
    standardNameHi: 'लेप्रोस्कोपिक पित्ताशय सर्जरी (Gallbladder Removal)',
    synonyms: ['gallbladder removal', 'gallstone surgery', 'pittashay pathri', 'lap chole'],
    category: 'surgery',
    specialty: 'General Surgery / Gastroenterology',
    wardAdjusts: true,
    superSpecialtyApplies: false,
    stayDaysCap: 3,
    cghsBaseInr: 36300,
  },
  {
    code: 'SRV_C_SECTION',
    cghsCode: null,
    standardName: 'Caesarean Section',
    standardNameHi: 'सिजेरियन डिलीवरी (C-Section)',
    synonyms: ['c-section', 'lscs', 'cesarean delivery', 'operation delivery'],
    category: 'surgery',
    specialty: 'Obstetrics',
    wardAdjusts: true,
    superSpecialtyApplies: false,
    stayDaysCap: 7,
    cghsBaseInr: 53000,
  },
  {
    code: 'SRV_C_SECTION_HIGH_RISK',
    cghsCode: null,
    standardName: 'Caesarean Delivery (High Risk Pregnancy)',
    standardNameHi: 'उच्च जोखिम सिजेरियन डिलीवरी',
    synonyms: ['high risk c-section', 'high risk lscs', 'complicated delivery'],
    category: 'surgery',
    specialty: 'Obstetrics',
    wardAdjusts: true,
    superSpecialtyApplies: false,
    stayDaysCap: 7,
    cghsBaseInr: 63000,
  },
  {
    code: 'SRV_ANGIOPLASTY',
    cghsCode: null,
    standardName: 'Balloon Coronary Angioplasty',
    standardNameHi: 'बैलून कोरोनरी एंजियोप्लास्टी',
    synonyms: ['ptca', 'heart angioplasty', 'coronary stenting', 'cardiac angioplasty'],
    category: 'procedure',
    specialty: 'Cardiology',
    wardAdjusts: true,
    superSpecialtyApplies: true,
    stayDaysCap: 3,
    cghsBaseInr: 97000,
  },
  {
    code: 'SRV_TKR',
    cghsCode: null,
    standardName: 'Total Knee Joint Replacement',
    standardNameHi: 'टोटल नी जॉइंट रिप्लेसमेंट (घुटना प्रत्यारोपण)',
    synonyms: ['knee replacement', 'tkr', 'ghutna badalna', 'arthroplasty'],
    category: 'surgery',
    specialty: 'Orthopaedics',
    wardAdjusts: true,
    superSpecialtyApplies: true,
    stayDaysCap: 12,
    cghsBaseInr: 152000,
  },
];

const DEMO_FACILITIES = [
  {
    abdmHfrId: 'DEMO-HFR-IND-001',
    name: 'Demo Hospital A — Vijay Nagar (Sample)',
    facilityType: 'hospital',
    addressLine: 'Plot 14, Scheme 54, Vijay Nagar',
    area: 'Vijay Nagar',
    pincode: '452010',
    lat: 22.7533,
    lng: 75.8937,
    phone: '+91-731-0001001',
    website: 'https://demo-a.sehatroute.local',
    accreditation: 'nabh_nabl',
    nabhAccredited: true,
    pmjayEmpaneled: true,
    cghsEmpaneled: true,
    emergency24x7: true,
    verificationStatus: 'verified',
    serviceCodes: ['SRV_CN001', 'SRV_CN002', 'SRV_LB012', 'SRV_USG_ABDOMEN', 'SRV_LAP_CHOLE', 'SRV_C_SECTION'],
  },
  {
    abdmHfrId: 'DEMO-HFR-IND-002',
    name: 'Demo Multispecialty B — Palasia (Sample)',
    facilityType: 'hospital',
    addressLine: '22 New Palasia Main Road',
    area: 'Palasia',
    pincode: '452001',
    lat: 22.7244,
    lng: 75.8839,
    phone: '+91-731-0001002',
    website: 'https://demo-b.sehatroute.local',
    accreditation: 'super_specialty',
    nabhAccredited: true,
    pmjayEmpaneled: true,
    cghsEmpaneled: false,
    emergency24x7: true,
    verificationStatus: 'verified',
    serviceCodes: ['SRV_CN001', 'SRV_CN003', 'SRV_LB012', 'SRV_RI027', 'SRV_LAP_CHOLE', 'SRV_ANGIOPLASTY'],
  },
  {
    abdmHfrId: 'DEMO-HFR-IND-003',
    name: 'Demo Diagnostic Centre C — Bhawarkua (Sample)',
    facilityType: 'diagnostic_center',
    addressLine: '108 AB Road, Bhawarkua Square',
    area: 'Bhawarkua',
    pincode: '452001',
    lat: 22.6926,
    lng: 75.8676,
    phone: '+91-731-0001003',
    website: 'https://demo-c.sehatroute.local',
    accreditation: 'nabh_nabl',
    nabhAccredited: true,
    pmjayEmpaneled: false,
    cghsEmpaneled: true,
    emergency24x7: false,
    verificationStatus: 'verified',
    serviceCodes: ['SRV_LB001', 'SRV_LB010', 'SRV_LB012', 'SRV_LB100', 'SRV_LB101', 'SRV_LB102', 'SRV_USG_ABDOMEN', 'SRV_RI027'],
  },
  {
    abdmHfrId: 'DEMO-HFR-IND-004',
    name: 'Demo Care Hospital D — Rajwada (Sample)',
    facilityType: 'hospital',
    addressLine: '45 MG Road, Near Rajwada',
    area: 'Rajwada',
    pincode: '452002',
    lat: 22.7185,
    lng: 75.8548,
    phone: '+91-731-0001004',
    website: null,
    accreditation: 'non_nabh',
    nabhAccredited: false,
    pmjayEmpaneled: true,
    cghsEmpaneled: false,
    emergency24x7: true,
    verificationStatus: 'verified',
    serviceCodes: ['SRV_CN001', 'SRV_CN002', 'SRV_LB001', 'SRV_LB012', 'SRV_NORMAL_DELIVERY', 'SRV_C_SECTION'],
  },
  {
    abdmHfrId: 'DEMO-HFR-IND-005',
    name: 'Demo Super Speciality E — Bypass Rd (Sample)',
    facilityType: 'hospital',
    addressLine: 'Bypass Road, Near Nipania',
    area: 'Nipania',
    pincode: '452010',
    lat: 22.7615,
    lng: 75.9125,
    phone: '+91-731-0001005',
    website: 'https://demo-e.sehatroute.local',
    accreditation: 'super_specialty',
    nabhAccredited: true,
    pmjayEmpaneled: false,
    cghsEmpaneled: true,
    emergency24x7: true,
    verificationStatus: 'verified',
    serviceCodes: ['SRV_CN003', 'SRV_LB024', 'SRV_ANGIOPLASTY', 'SRV_TKR', 'SRV_LAP_CHOLE'],
  },
  {
    abdmHfrId: 'DEMO-HFR-IND-006',
    name: 'Demo Family Clinic F — Annapurna (Sample)',
    facilityType: 'clinic',
    addressLine: '12 Annapurna Main Road',
    area: 'Annapurna',
    pincode: '452009',
    lat: 22.6894,
    lng: 75.8397,
    phone: '+91-731-0001006',
    website: null,
    accreditation: 'non_nabh',
    nabhAccredited: false,
    pmjayEmpaneled: false,
    cghsEmpaneled: false,
    emergency24x7: false,
    verificationStatus: 'verified',
    serviceCodes: ['SRV_CN001', 'SRV_LB001', 'SRV_LB012', 'SRV_LB100'],
  },
  {
    abdmHfrId: 'DEMO-HFR-IND-007',
    name: 'Demo Heart & Ortho G — MG Road (Sample)',
    facilityType: 'hospital',
    addressLine: '88 Race Course Road',
    area: 'MG Road',
    pincode: '452003',
    lat: 22.7258,
    lng: 75.8752,
    phone: '+91-731-0001007',
    website: null,
    accreditation: 'nabh_nabl',
    nabhAccredited: true,
    pmjayEmpaneled: true,
    cghsEmpaneled: false,
    emergency24x7: true,
    verificationStatus: 'pending',
    serviceCodes: ['SRV_CN003', 'SRV_ANGIOPLASTY', 'SRV_TKR'],
  },
  {
    abdmHfrId: 'DEMO-HFR-IND-008',
    name: 'Demo Maternity & Eye H — Sudama Nagar (Sample)',
    facilityType: 'hospital',
    addressLine: 'Sector D, Sudama Nagar',
    area: 'Sudama Nagar',
    pincode: '452009',
    lat: 22.6942,
    lng: 75.8304,
    phone: '+91-731-0001008',
    website: null,
    accreditation: 'non_nabh',
    nabhAccredited: false,
    pmjayEmpaneled: true,
    cghsEmpaneled: false,
    emergency24x7: false,
    verificationStatus: 'needs_refresh',
    serviceCodes: ['SRV_CN001', 'SRV_PHACO_IOL', 'SRV_NORMAL_DELIVERY', 'SRV_C_SECTION', 'SRV_C_SECTION_HIGH_RISK'],
  },
];

const DEMO_DOCTORS = [
  { reg: 'DEMO-MP-0001', facilityIdx: 0, name: 'Dr. Ananya Verma (Demo)', qual: 'MBBS, MD (Medicine)', spec: 'General Medicine', ev: 'provider_confirmed', status: 'verified' },
  { reg: 'DEMO-MP-0002', facilityIdx: 0, name: 'Dr. Rajesh Kulkarni (Demo)', qual: 'MBBS, MS (General Surgery)', spec: 'General Surgery / Gastroenterology', ev: 'provider_confirmed', status: 'verified' },
  { reg: 'DEMO-MP-0003', facilityIdx: 1, name: 'Dr. Siddharth Joshi (Demo)', qual: 'MBBS, DM (Cardiology)', spec: 'Cardiology', ev: 'provider_confirmed', status: 'verified' },
  { reg: 'DEMO-MP-0004', facilityIdx: 1, name: 'Dr. Kavita Tiwari (Demo)', qual: 'MBBS, MD (Gastroenterology)', spec: 'Gastroenterology', ev: 'nmr_pending', status: 'verified' },
  { reg: 'DEMO-MP-0005', facilityIdx: 2, name: 'Dr. Vivek Patidar (Demo)', qual: 'MBBS, MD (Radiodiagnosis)', spec: 'Radiology', ev: 'provider_confirmed', status: 'verified' },
  { reg: 'DEMO-MP-0006', facilityIdx: 3, name: 'Dr. Sunita Chouhan (Demo)', qual: 'MBBS, MS (OBG)', spec: 'Obstetrics', ev: 'provider_confirmed', status: 'verified' },
  { reg: 'DEMO-MP-0007', facilityIdx: 4, name: 'Dr. Arvind Malhotra (Demo)', qual: 'MBBS, MS (Orthopaedics)', spec: 'Orthopaedics', ev: 'provider_confirmed', status: 'verified' },
  { reg: 'DEMO-MP-0008', facilityIdx: 5, name: 'Dr. Neha Saxena (Demo)', qual: 'MBBS', spec: 'General Medicine', ev: 'self_declared', status: 'verified' },
  { reg: 'DEMO-MP-0009', facilityIdx: 6, name: 'Dr. Rohan Deshmukh (Demo)', qual: 'MBBS, DM (Cardiology)', spec: 'Cardiology', ev: 'nmr_pending', status: 'pending' },
  { reg: 'DEMO-MP-0010', facilityIdx: 7, name: 'Dr. Priya Agrawal (Demo)', qual: 'MBBS, MS (Ophthalmology)', spec: 'Ophthalmology', ev: 'nmr_pending', status: 'pending' },
];

async function seed(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Price Sources (idempotent by source_label)
    const upsertSource = async (
      sourceType: string,
      label: string,
      url: string | null,
      effectiveDate: string,
      checkedDate: string,
      note: string
    ): Promise<string> => {
      const existing = await client.query(
        'SELECT id FROM price_sources WHERE source_label = $1 LIMIT 1',
        [label]
      );
      if (existing.rowCount && existing.rowCount > 0) {
        return existing.rows[0].id as string;
      }
      const inserted = await client.query(
        `INSERT INTO price_sources
          (source_type, source_label, reference_url, effective_date, checked_date, applicability_note, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $6)
         RETURNING id`,
        [sourceType, label, url, effectiveDate, checkedDate, note]
      );
      return inserted.rows[0].id as string;
    };

    const cghsSourceId = await upsertSource(
      'cghs_benchmark',
      'CGHS Revised Rate Notification (Oct 2025)',
      'https://cghs.mohfw.gov.in',
      '2025-10-13',
      '2025-10-13',
      'Applies to CGHS-empanelled HCOs and eligible CGHS reimbursement claims only — NOT a universal private hospital ceiling.'
    );

    const nonCghsRefSourceId = await upsertSource(
      'historical_research',
      'Reference Estimate (Non-CGHS Coded)',
      null,
      '2025-10-13',
      '2025-10-13',
      'Illustrative reference estimate only — no confirmed CGHS code on file; NOT an official CGHS benchmark.'
    );

    const demoSourceId = await upsertSource(
      'demo_synthetic',
      'Synthetic Hackathon Demo Facility Price',
      null,
      '2026-12-01',
      '2026-12-01',
      'Illustrative demo record pending real provider confirmation — NOT a real hospital quote.'
    );

    // 2. Services + CGHS Base Benchmarks
    const serviceIdByCode = new Map<string, string>();
    for (const s of SERVICES) {
      const res = await client.query(
        `INSERT INTO services
          (code, cghs_code, standard_name, standard_name_hi, synonyms_json, category, specialty, ward_adjusts, super_specialty_applies, stay_days_cap)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10)
         ON CONFLICT (standard_name) DO UPDATE SET
           code = EXCLUDED.code,
           cghs_code = EXCLUDED.cghs_code,
           standard_name_hi = EXCLUDED.standard_name_hi,
           synonyms_json = EXCLUDED.synonyms_json,
           category = EXCLUDED.category,
           specialty = EXCLUDED.specialty,
           ward_adjusts = EXCLUDED.ward_adjusts,
           super_specialty_applies = EXCLUDED.super_specialty_applies,
           stay_days_cap = EXCLUDED.stay_days_cap
         RETURNING id`,
        [
          s.code,
          s.cghsCode,
          s.standardName,
          s.standardNameHi,
          JSON.stringify(s.synonyms),
          s.category,
          s.specialty,
          s.wardAdjusts,
          s.superSpecialtyApplies,
          s.stayDaysCap,
        ]
      );
      const serviceId = res.rows[0].id as string;
      serviceIdByCode.set(s.code, serviceId);

      // Only confirmed CGHS-coded services are inserted as official CGHS benchmarks;
      // uncoded services use historical_research reference estimates.
      const isOfficialCghs = Boolean(s.cghsCode);
      const targetSourceId = isOfficialCghs ? cghsSourceId : nonCghsRefSourceId;
      const existingObs = await client.query(
        `SELECT id FROM price_observations
         WHERE facility_id IS NULL AND service_id = $1 AND price_source_id = $2
         LIMIT 1`,
        [serviceId, targetSourceId]
      );
      if (!existingObs.rowCount) {
        await client.query(
          `INSERT INTO price_observations
            (facility_id, service_id, price_source_id, city_tier, min_inr, expected_inr, max_inr,
             ward_scope, accreditation_scope, applicability_scope, cghs_eligible_assumed, evidence_level, status, notes)
           VALUES (NULL, $1, $2, 'X', $3, $3, $3, 'semi_private', 'nabh_nabl',
                   $4, $5, $6, 'approved', $7)`,
          [
            serviceId,
            targetSourceId,
            s.cghsBaseInr,
            isOfficialCghs
              ? 'CGHS Tier X Metro / NABH / Semi-Private'
              : 'Reference Estimate (Non-CGHS Coded) / Tier X',
            isOfficialCghs,
            isOfficialCghs ? 'high' : 'medium',
            isOfficialCghs
              ? 'Official CGHS Oct 2025 base rate (notified 3 Oct 2025, effective 13 Oct 2025).'
              : 'Non-CGHS reference estimate — no verified CGHS code on file.',
          ]
        );
      }
    }

    // 3. Indore Demo Facilities
    const facilityIds: string[] = [];
    for (const f of DEMO_FACILITIES) {
      const res = await client.query(
        `INSERT INTO facilities
          (is_demo_synthetic, name, facility_type, abdm_hfr_id, address_line, area, city, state, pincode,
           city_tier, lat, lng, phone, website, emergency_24x7, nabh_accredited, pmjay_empaneled,
           cghs_empaneled, accreditation, verification_status, verified_at)
         VALUES (TRUE, $1, $2, $3, $4, $5, 'Indore', 'Madhya Pradesh', $6,
                 'Y', $7, $8, $9, $10, $11, $12, $13,
                 $14, $15, $16, CASE WHEN $16 = 'verified' THEN NOW() ELSE NULL END)
         ON CONFLICT (abdm_hfr_id) DO UPDATE SET
           name = EXCLUDED.name,
           verification_status = EXCLUDED.verification_status
         RETURNING id`,
        [
          f.name,
          f.facilityType,
          f.abdmHfrId,
          f.addressLine,
          f.area,
          f.pincode,
          f.lat,
          f.lng,
          f.phone,
          f.website,
          f.emergency24x7,
          f.nabhAccredited,
          f.pmjayEmpaneled,
          f.cghsEmpaneled,
          f.accreditation,
          f.verificationStatus,
        ]
      );
      const facilityId = res.rows[0].id as string;
      facilityIds.push(facilityId);

      for (const sCode of f.serviceCodes) {
        const sId = serviceIdByCode.get(sCode);
        if (!sId) continue;
        await client.query(
          `INSERT INTO facility_services (facility_id, service_id, is_available)
           VALUES ($1, $2, TRUE)
           ON CONFLICT (facility_id, service_id) DO NOTHING`,
          [facilityId, sId]
        );
      }
    }

    // 4. Demo Users (explicitly disabled in production)
    let adminUserId: string | null = null;
    let providerUserId: string | null = null;

    if (process.env.NODE_ENV !== 'production') {
      const upsertUser = async (
        email: string,
        fullName: string,
        role: 'admin' | 'provider' | 'patient',
        plainPassword: string,
        linkedFacilityId: string | null
      ): Promise<string> => {
        const existing = await client.query('SELECT id FROM users WHERE email = $1', [email]);
        if (existing.rowCount && existing.rowCount > 0) {
          return existing.rows[0].id as string;
        }
        const inserted = await client.query(
          `INSERT INTO users (email, password_hash, full_name, role, preferred_language, linked_facility_id)
           VALUES ($1, $2, $3, $4, 'en', $5)
           RETURNING id`,
          [email, hashPassword(plainPassword), fullName, role, linkedFacilityId]
        );
        return inserted.rows[0].id as string;
      };

      adminUserId = await upsertUser(
        'admin@sehatroute.demo',
        'SehatRoute Demo Admin',
        'admin',
        'AdminDemo@2026',
        null
      );
      providerUserId = await upsertUser(
        'provider@sehatroute.demo',
        'Demo Hospital A Coordinator',
        'provider',
        'ProviderDemo@2026',
        facilityIds[0]
      );
      await upsertUser(
        'patient@sehatroute.demo',
        'Aarav Demo Patient',
        'patient',
        'PatientDemo@2026',
        null
      );
    } else {
      console.log('[seed] NODE_ENV=production: skipping demo user account creation.');
    }

    // 5. Demo Doctors
    for (const d of DEMO_DOCTORS) {
      const facilityId = facilityIds[d.facilityIdx];
      await client.query(
        `INSERT INTO doctors
          (is_demo_synthetic, facility_id, full_name, registration_no, state_medical_council,
           qualification, specialty, specialty_evidence, verification_status, verified_at, verified_by)
         VALUES (TRUE, $1, $2, $3, 'Madhya Pradesh Medical Council (Demo)', $4, $5, $6, $7,
                 CASE WHEN $7 = 'verified' THEN NOW() ELSE NULL END,
                 CASE WHEN $7 = 'verified' THEN $8::uuid ELSE NULL END)
         ON CONFLICT (registration_no, state_medical_council) DO NOTHING`,
        [facilityId, d.name, d.reg, d.qual, d.spec, d.ev, d.status, adminUserId]
      );
    }

    // 6. Demo Facility Price Observations (mix of approved, 2 pending, 2 outdated; some pairs left empty intentionally)
    const demoPrices: Array<{
      facilityIdx: number;
      serviceCode: string;
      min: number;
      expected: number;
      max: number;
      status: 'approved' | 'pending' | 'outdated';
      note: string;
    }> = [
      { facilityIdx: 0, serviceCode: 'SRV_CN001', min: 400, expected: 500, max: 600, status: 'approved', note: 'Demo OPD range (Tier Y)' },
      { facilityIdx: 0, serviceCode: 'SRV_LB012', min: 280, expected: 350, max: 450, status: 'approved', note: 'Demo CBC lab range' },
      { facilityIdx: 0, serviceCode: 'SRV_LAP_CHOLE', min: 34000, expected: 42000, max: 52000, status: 'approved', note: 'Demo package semi-private' },
      // Intentionally omit SRV_USG_ABDOMEN & SRV_C_SECTION for Facility 0 to test "Price not available"
      { facilityIdx: 1, serviceCode: 'SRV_CN003', min: 700, expected: 900, max: 1200, status: 'approved', note: 'Demo super-specialty OPD' },
      { facilityIdx: 1, serviceCode: 'SRV_ANGIOPLASTY', min: 95000, expected: 118000, max: 145000, status: 'approved', note: 'Demo cardiology estimate' },
      { facilityIdx: 2, serviceCode: 'SRV_USG_ABDOMEN', min: 750, expected: 900, max: 1100, status: 'approved', note: 'Demo imaging range' },
      { facilityIdx: 2, serviceCode: 'SRV_RI027', min: 1100, expected: 1400, max: 1800, status: 'approved', note: 'Demo fibroscan range' },
      { facilityIdx: 3, serviceCode: 'SRV_NORMAL_DELIVERY', min: 28000, expected: 34000, max: 42000, status: 'approved', note: 'Demo maternity package' },
      // 2 Pending observations awaiting Admin review
      { facilityIdx: 0, serviceCode: 'SRV_CN002', min: 350, expected: 450, max: 550, status: 'pending', note: 'Submitted by provider for admin review' },
      { facilityIdx: 4, serviceCode: 'SRV_TKR', min: 145000, expected: 175000, max: 210000, status: 'pending', note: 'Pending implant tier verification' },
      // 2 Outdated observations to light up freshness dashboard
      { facilityIdx: 5, serviceCode: 'SRV_CN001', min: 250, expected: 300, max: 400, status: 'outdated', note: 'Old 2024 tariff — needs refresh' },
      { facilityIdx: 7, serviceCode: 'SRV_PHACO_IOL', min: 15000, expected: 18500, max: 24000, status: 'outdated', note: 'Expired lens tariff — needs refresh' },
    ];

    for (const p of demoPrices) {
      const fId = facilityIds[p.facilityIdx];
      const sId = serviceIdByCode.get(p.serviceCode);
      if (!fId || !sId) continue;

      const existing = await client.query(
        `SELECT id FROM price_observations
         WHERE facility_id = $1 AND service_id = $2 AND price_source_id = $3
         LIMIT 1`,
        [fId, sId, demoSourceId]
      );
      if (!existing.rowCount) {
        await client.query(
          `INSERT INTO price_observations
            (facility_id, service_id, price_source_id, city_tier, min_inr, expected_inr, max_inr,
             ward_scope, accreditation_scope, applicability_scope, cghs_eligible_assumed,
             evidence_level, status, submitted_by, verified_by, verified_at, notes)
           VALUES ($1, $2, $3, 'Y', $4, $5, $6, 'semi_private', 'demo',
                   'Demo Pilot Facility (Indore Tier Y) — Illustrative Only', FALSE,
                   'low', $7, $8,
                   CASE WHEN $7 = 'approved' THEN $9::uuid ELSE NULL END,
                   CASE WHEN $7 = 'approved' THEN NOW() ELSE NULL END,
                   $10)`,
          [fId, sId, demoSourceId, p.min, p.expected, p.max, p.status, providerUserId, adminUserId, p.note]
        );
      }
    }

    await seedPhase6(client);
    await seedPhase7(client);
    await seedPhase8(client);
    await seedRealIndoreHospitals(client);

    await client.query('COMMIT');
    console.log('[seed] Idempotent Phase 1 seed completed.');
    console.log('[seed] Hackathon Demo Accounts:');
    console.log('  - Admin:    admin@sehatroute.demo / AdminDemo@2026');
    console.log('  - Provider: provider@sehatroute.demo / ProviderDemo@2026');
    console.log('  - Patient:  patient@sehatroute.demo / PatientDemo@2026');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error('[seed] Seed failed:', err);
  process.exit(1);
});
