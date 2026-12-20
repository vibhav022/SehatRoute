import type { PoolClient } from 'pg';
import { pool } from '../config/db';

function futureDateStr(daysAhead: number): string {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export async function seedPhase7(client: PoolClient): Promise<void> {
  const providerRes = await client.query(
    `SELECT id, linked_facility_id FROM users WHERE email = 'provider@sehatroute.demo' LIMIT 1`
  );
  const patientRes = await client.query(
    `SELECT id FROM users WHERE email = 'patient@sehatroute.demo' LIMIT 1`
  );

  const providerId = (providerRes.rows[0]?.id as string | undefined) ?? null;
  const patientId = (patientRes.rows[0]?.id as string | undefined) ?? null;

  // Fetch verified demo doctors from Facility 1 & 2
  const docsRes = await client.query(
    `SELECT d.id, d.facility_id
     FROM doctors d
     JOIN facilities f ON f.id = d.facility_id
     WHERE d.verification_status = 'verified' AND d.is_demo_synthetic = TRUE
     ORDER BY d.registration_no
     LIMIT 4`
  );

  if (docsRes.rowCount && docsRes.rowCount > 0) {
    const existingSlots = await client.query(`SELECT COUNT(*)::int AS cnt FROM consultation_slots`);
    if (existingSlots.rows[0].cnt === 0) {
      const slotSpecs = [
        {
          docIdx: 0,
          days: 2,
          start: '10:00',
          end: '10:20',
          mode: 'video',
          isFree: true,
          fee: 0,
          terms: 'Demo synthetic free community slot — verify availability',
        },
        {
          docIdx: 1 % docsRes.rows.length,
          days: 3,
          start: '11:30',
          end: '11:50',
          mode: 'in_person',
          isFree: true,
          fee: 0,
          terms: 'Demo synthetic free community slot — first 5 patients',
        },
        {
          docIdx: 0,
          days: 4,
          start: '16:00',
          end: '16:20',
          mode: 'in_person',
          isFree: false,
          fee: 500,
          terms: 'Standard OPD consultation (demo)',
        },
        {
          docIdx: 1 % docsRes.rows.length,
          days: 5,
          start: '17:00',
          end: '17:20',
          mode: 'video',
          isFree: false,
          fee: 600,
          terms: 'Video teleconsultation (demo)',
        },
        {
          docIdx: 2 % docsRes.rows.length,
          days: 6,
          start: '10:30',
          end: '10:50',
          mode: 'in_person',
          isFree: false,
          fee: null,
          terms: 'Fee confirmed by facility desk',
        },
        {
          docIdx: 3 % docsRes.rows.length,
          days: 7,
          start: '12:00',
          end: '12:20',
          mode: 'video',
          isFree: false,
          fee: 800,
          terms: 'Specialist teleconsultation (demo)',
        },
      ];

      for (const s of slotSpecs) {
        const doc = docsRes.rows[s.docIdx];
        const dateStr = futureDateStr(s.days);
        const startTs = `${dateStr}T${s.start}:00+05:30`;
        const endTs = `${dateStr}T${s.end}:00+05:30`;

        await client.query(
          `INSERT INTO consultation_slots
            (doctor_id, facility_id, slot_start, slot_end, slot_date, start_time, end_time,
             mode, is_free_offer, fee_inr, terms_note, status, created_by)
           VALUES ($1, $2, $3::timestamptz, $4::timestamptz, $5::date, $6, $7,
                   $8, $9, $10, $11, 'open', $12)`,
          [
            doc.id,
            doc.facility_id,
            startTs,
            endTs,
            dateStr,
            s.start,
            s.end,
            s.mode,
            s.isFree,
            s.fee,
            s.terms,
            providerId,
          ]
        );
      }
    }
  }

  // Default consent_records for patient@sehatroute.demo
  if (patientId) {
    const consents: Array<{ purpose: string; granted: boolean; summary: string }> = [
      { purpose: 'health_profile', granted: true, summary: 'Store optional personal health history in Vault' },
      { purpose: 'doctor_sharing', granted: false, summary: 'Share specific Vault documents with doctors' },
      { purpose: 'location', granted: false, summary: 'Use GPS/city location for nearby care discovery' },
      { purpose: 'ai_processing', granted: true, summary: 'Analyze PII-scrubbed queries with AI Copilot' },
    ];

    for (const c of consents) {
      await client.query(
        `INSERT INTO consent_records
          (user_id, consent_type, purpose, policy_version, notice_version, granted, purpose_summary)
         VALUES ($1, $2, $2, 'v1.0-2026', 'v1.0-2026', $3, $4)
         ON CONFLICT (user_id, purpose) WHERE purpose IS NOT NULL DO NOTHING`,
        [patientId, c.purpose, c.granted, c.summary]
      );
    }

    const pNotif = await client.query(
      `SELECT 1 FROM notifications WHERE user_id = $1 AND type = 'welcome_phase7' LIMIT 1`,
      [patientId]
    );
    if (!pNotif.rowCount) {
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, category, link_path, link_route)
         VALUES ($1, 'welcome_phase7', 'Welcome to Doctor Connect & Vault',
                 'You can now book verified consultation slots and share Vault records with expiry.',
                 'consult', '/app/consults', '/app/consults')`,
        [patientId]
      );
    }
  }

  if (providerId) {
    const prNotif = await client.query(
      `SELECT 1 FROM notifications WHERE user_id = $1 AND type = 'welcome_phase7' LIMIT 1`,
      [providerId]
    );
    if (!prNotif.rowCount) {
      await client.query(
        `INSERT INTO notifications (user_id, type, title, body, category, link_path, link_route)
         VALUES ($1, 'welcome_phase7', 'Provider Consults Ready',
                 'Manage consultation slots and incoming patient requests in Provider Consults.',
                 'consult', '/provider/consults', '/provider/consults')`,
        [providerId]
      );
    }
  }
}

if (require.main === module) {
  (async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await seedPhase7(client);
      await client.query('COMMIT');
      console.log('[seed:phase7] Seeded consultation slots, consents, and welcome notifications.');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
      await pool.end();
    }
  })().catch((err) => {
    console.error('[seed:phase7] Failed:', err);
    process.exit(1);
  });
}
