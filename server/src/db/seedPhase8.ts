import type { PoolClient } from 'pg';
import { pool } from '../config/db';

const ERAKTKOSH_URL =
  'https://eraktkosh.mohfw.gov.in/BLDAHIMS/bloodbank/stockAvailability.cnt';

export async function seedPhase8(client: PoolClient): Promise<void> {
  // 1. 3 Synthetic Indore Blood Bank Directory Placeholders
  const bloodBanks = [
    {
      name: 'Demo Regional Blood Centre — Vijay Nagar (Sample)',
      area: 'Plot 8, Scheme 54, Vijay Nagar, Indore',
      status: 'verified',
      lastUpdated: new Date().toISOString(),
    },
    {
      name: 'Demo City Blood Bank — Palasia (Sample Pending)',
      area: 'MG Road, Palasia, Indore',
      status: 'pending',
      lastUpdated: null,
    },
    {
      name: 'Demo Charitable Blood Unit — Rajwada (Sample Needs Refresh)',
      area: 'Near Rajwada Square, Indore',
      status: 'needs_refresh',
      lastUpdated: '2025-02-01T00:00:00Z',
    },
  ];

  const defaultComponents = [
    { group: 'O+', component: 'Whole Blood / PRBC', status: 'confirm_with_bank' },
    { group: 'A+', component: 'Whole Blood / PRBC', status: 'confirm_with_bank' },
    { group: 'B+', component: 'Platelets / FFP', status: 'unknown' },
  ];

  for (const bb of bloodBanks) {
    const existing = await client.query(
      `SELECT id FROM blood_bank_records WHERE bank_name = $1 LIMIT 1`,
      [bb.name]
    );
    if (!existing.rowCount) {
      await client.query(
        `INSERT INTO blood_bank_records
          (bank_name, name, is_demo_synthetic, city, district, state, state_name, city_tier,
           address, phone, blood_group, units_available, components_json, source_label,
           source_name, source_url, verification_status, last_updated_at)
         VALUES ($1, $1, TRUE, 'Indore', 'Indore', 'Madhya Pradesh', 'Madhya Pradesh', 'Y',
                 $2, 'Verify directly on eRaktKosh', 'ALL', 0, $3::jsonb,
                 'Demo Placeholder — Check eRaktKosh Live',
                 'Demo Placeholder — Check eRaktKosh Live', $4, $5, $6)`,
        [
          bb.name,
          bb.area,
          JSON.stringify(defaultComponents),
          ERAKTKOSH_URL,
          bb.status,
          bb.lastUpdated,
        ]
      );
    }
  }

  // 2. 2 Synthetic Bhopal Expansion Draft Facilities (status = 'pending')
  const bhopalDrafts = [
    {
      hfr: 'DEMO-HFR-BPL-001',
      name: 'Demo Bhopal Multispecialty — MP Nagar (Draft Expansion)',
      address: 'Zone 2, MP Nagar, Bhopal',
      area: 'MP Nagar',
      pincode: '462011',
      lat: 23.2313,
      lng: 77.4326,
    },
    {
      hfr: 'DEMO-HFR-BPL-002',
      name: 'Demo Bhopal Diagnostic Hub — Arera Colony (Draft Expansion)',
      address: 'E-4 Arera Colony, Bhopal',
      area: 'Arera Colony',
      pincode: '462016',
      lat: 23.2156,
      lng: 77.4304,
    },
  ];

  for (const bf of bhopalDrafts) {
    await client.query(
      `INSERT INTO facilities
        (is_demo_synthetic, name, facility_type, abdm_hfr_id, address_line, area, city, state,
         pincode, city_tier, lat, lng, accreditation, verification_status)
       VALUES (TRUE, $1, 'hospital', $2, $3, $4, 'Bhopal', 'Madhya Pradesh',
               $5, 'Y', $6, $7, 'nabh_nabl', 'pending')
       ON CONFLICT (abdm_hfr_id) DO NOTHING`,
      [bf.name, bf.hfr, bf.address, bf.area, bf.pincode, bf.lat, bf.lng]
    );
  }

  // 3. 1 Synthetic Completed Consultation + 1 Pending Verified-Visit Review for patient@sehatroute.demo
  const patientRes = await client.query(
    `SELECT id FROM users WHERE email = 'patient@sehatroute.demo' LIMIT 1`
  );
  const facRes = await client.query(
    `SELECT id FROM facilities WHERE abdm_hfr_id = 'DEMO-HFR-IND-001' LIMIT 1`
  );
  const docRes = await client.query(
    `SELECT id FROM doctors WHERE registration_no = 'DEMO-MP-0001' LIMIT 1`
  );

  if (patientRes.rowCount && facRes.rowCount && docRes.rowCount) {
    const patientId = patientRes.rows[0].id as string;
    const facId = facRes.rows[0].id as string;
    const docId = docRes.rows[0].id as string;

    const existingCompleted = await client.query(
      `SELECT id FROM consultation_requests
       WHERE patient_user_id = $1 AND facility_id = $2 AND status = 'completed' LIMIT 1`,
      [patientId, facId]
    );

    let consultId: string;
    if (existingCompleted.rowCount) {
      consultId = existingCompleted.rows[0].id as string;
    } else {
      const ins = await client.query(
        `INSERT INTO consultation_requests
          (doctor_id, facility_id, patient_user_id, patient_name_confirmed,
           patient_age_confirmed, initiated_by, consent_recorded, consent_note,
           reason_summary, status, provider_note, completed_at)
         VALUES ($1, $2, $3, 'Aarav Demo Patient', 34, 'patient', TRUE,
                 'Implied patient-initiated consent recorded.',
                 'Demo completed OPD follow-up visit', 'completed',
                 'Demo visit completed — eligible for verified-visit service review.', NOW())
         RETURNING id`,
        [docId, facId, patientId]
      );
      consultId = ins.rows[0].id as string;
    }

    const existingRev = await client.query(
      `SELECT id FROM reviews WHERE consultation_request_id = $1 LIMIT 1`,
      [consultId]
    );
    if (!existingRev.rowCount) {
      await client.query(
        `INSERT INTO reviews
          (patient_user_id, facility_id, doctor_id, consultation_request_id,
           rating, verified_visit, is_verified_visit,
           appointment_rating, communication_rating, billing_transparency_rating,
           cleanliness_rating, overall_rating, comment, moderation_status)
         VALUES ($1, $2, $3, $4, 4, TRUE, TRUE, 5, 4, 4, 4, 4,
                 'Demo verified visit review: transparent billing desk explanation and timely slot.',
                 'pending')`,
        [patientId, facId, docId, consultId]
      );
    }
  }
}

if (require.main === module) {
  (async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await seedPhase8(client);
      await client.query('COMMIT');
      console.log('[seed:phase8] Seeded blood bank placeholders, Bhopal drafts, and demo review.');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
      await pool.end();
    }
  })().catch((err) => {
    console.error('[seed:phase8] Failed:', err);
    process.exit(1);
  });
}
