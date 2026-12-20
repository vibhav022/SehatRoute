import type { PoolClient } from 'pg';
import { pool } from '../config/db';

interface RealHospitalSeed {
  name: string;
  facilityType: 'hospital';
  addressLine: string;
  area: string;
  pincode: string;
  lat: number;
  lng: number;
  website: string | null;
  emergency24x7: boolean;
  serviceCodes: string[];
}

/**
 * Real Indore hospitals verified from indore.nic.in and official hospital directories.
 * Prices, ABDM HFR IDs, and phone numbers are intentionally left NULL unless confirmed,
 * so the UI displays "Price not available — request quotation" instead of fabricated prices.
 */
const REAL_INDORE_HOSPITALS: RealHospitalSeed[] = [
  {
    name: 'Bombay Hospital, Indore',
    facilityType: 'hospital',
    addressLine: 'Eastern Ring Road, IDA Scheme No. 94/95, Tulsi Nagar, Vijay Nagar',
    area: 'Vijay Nagar',
    pincode: '452010',
    lat: 22.757979,
    lng: 75.902796,
    website: 'https://www.bombayhospitalindore.com',
    emergency24x7: true,
    serviceCodes: ['SRV_CN001', 'SRV_CN003', 'SRV_LB012', 'SRV_USG_ABDOMEN', 'SRV_LAP_CHOLE', 'SRV_ANGIOPLASTY', 'SRV_TKR'],
  },
  {
    name: 'Maharaja Yeshwantrao Hospital (MY Hospital)',
    facilityType: 'hospital',
    addressLine: 'CRP Line, Usha Ganj',
    area: 'Usha Ganj',
    pincode: '452001',
    lat: 22.714435,
    lng: 75.882936,
    website: null,
    emergency24x7: true,
    serviceCodes: ['SRV_CN001', 'SRV_CN002', 'SRV_LB001', 'SRV_LB012', 'SRV_USG_ABDOMEN', 'SRV_NORMAL_DELIVERY', 'SRV_C_SECTION'],
  },
  {
    name: 'Choithram Hospital and Research Centre',
    facilityType: 'hospital',
    addressLine: '14, Manik Bagh Road',
    area: 'Manik Bagh',
    pincode: '452014',
    lat: 22.6957,
    lng: 75.8548,
    website: null,
    emergency24x7: true,
    serviceCodes: ['SRV_CN001', 'SRV_CN003', 'SRV_LB012', 'SRV_USG_ABDOMEN', 'SRV_LAP_CHOLE', 'SRV_NORMAL_DELIVERY'],
  },
  {
    name: 'CARE CHL Hospitals, Indore',
    facilityType: 'hospital',
    addressLine: 'A.B. Road, near L.I.G. Square, RSS Nagar',
    area: 'LIG Square',
    pincode: '452008',
    lat: 22.732,
    lng: 75.889,
    website: 'https://www.carehospitals.com',
    emergency24x7: true,
    serviceCodes: ['SRV_CN001', 'SRV_CN003', 'SRV_LB012', 'SRV_USG_ABDOMEN', 'SRV_ANGIOPLASTY', 'SRV_LAP_CHOLE'],
  },
  {
    name: 'Medanta Super Speciality Hospital, Indore',
    facilityType: 'hospital',
    addressLine: 'Plot No. 8, PU04, Commercial Scheme 54, Rasoma Square, A.B. Road, Vijay Nagar',
    area: 'Vijay Nagar',
    pincode: '452010',
    lat: 22.7514,
    lng: 75.8893,
    website: null,
    emergency24x7: true,
    serviceCodes: ['SRV_CN001', 'SRV_CN003', 'SRV_LB012', 'SRV_USG_ABDOMEN', 'SRV_ANGIOPLASTY', 'SRV_TKR'],
  },
  {
    name: 'Apollo Hospitals, Vijay Nagar, Indore',
    facilityType: 'hospital',
    addressLine: 'Scheme No. 74C, Sector D, Vijay Nagar',
    area: 'Vijay Nagar',
    pincode: '452010',
    lat: 22.7531,
    lng: 75.8878,
    website: 'https://www.apollohospitals.com',
    emergency24x7: true,
    serviceCodes: ['SRV_CN001', 'SRV_CN003', 'SRV_LB012', 'SRV_USG_ABDOMEN', 'SRV_ANGIOPLASTY', 'SRV_TKR'],
  },
  {
    name: 'Kokilaben Dhirubhai Ambani Hospital, Indore',
    facilityType: 'hospital',
    addressLine: 'No. 1, BCM Estate, Sri Badalchand Mehta Marg, Nipania',
    area: 'Nipania',
    pincode: '452010',
    lat: 22.755,
    lng: 75.918,
    website: 'https://www.kokilabenhospital.com',
    emergency24x7: true,
    serviceCodes: ['SRV_CN001', 'SRV_CN003', 'SRV_LB012', 'SRV_USG_ABDOMEN', 'SRV_LAP_CHOLE', 'SRV_C_SECTION'],
  },
  {
    name: 'Greater Kailash Hospital, Indore',
    facilityType: 'hospital',
    addressLine: '11/2, Old Palasia, Greater Kailash Road',
    area: 'Old Palasia',
    pincode: '452018',
    lat: 22.723,
    lng: 75.885,
    website: null,
    emergency24x7: true,
    serviceCodes: ['SRV_CN001', 'SRV_LB012', 'SRV_USG_ABDOMEN', 'SRV_NORMAL_DELIVERY', 'SRV_LAP_CHOLE'],
  },
];

export async function seedRealIndoreHospitals(client: PoolClient): Promise<number> {
  const srvRes = await client.query('SELECT id, code FROM services WHERE code IS NOT NULL');
  const serviceIdByCode = new Map<string, string>();
  for (const r of srvRes.rows) {
    serviceIdByCode.set(r.code as string, r.id as string);
  }

  let insertedCount = 0;

  for (const h of REAL_INDORE_HOSPITALS) {
    const existing = await client.query(
      `SELECT id FROM facilities
       WHERE name = $1 AND city = 'Indore' AND is_demo_synthetic = FALSE
       LIMIT 1`,
      [h.name]
    );

    let facilityId: string;
    if (existing.rowCount && existing.rowCount > 0) {
      facilityId = existing.rows[0].id as string;
    } else {
      const ins = await client.query(
        `INSERT INTO facilities
          (is_demo_synthetic, name, facility_type, abdm_hfr_id, address_line, area, city, state,
           pincode, city_tier, lat, lng, phone, website, emergency_24x7,
           nabh_accredited, pmjay_empaneled, cghs_empaneled, accreditation,
           verification_status, verified_at)
         VALUES (FALSE, $1, $2, NULL, $3, $4, 'Indore', 'Madhya Pradesh',
                 $5, 'Y', $6, $7, NULL, $8, $9,
                 FALSE, FALSE, FALSE, 'unknown',
                 'verified', NOW())
         RETURNING id`,
        [
          h.name,
          h.facilityType,
          h.addressLine,
          h.area,
          h.pincode,
          h.lat,
          h.lng,
          h.website,
          h.emergency24x7,
        ]
      );
      facilityId = ins.rows[0].id as string;
      insertedCount += 1;
    }

    for (const sCode of h.serviceCodes) {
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

  return insertedCount;
}

if (require.main === module) {
  (async () => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const added = await seedRealIndoreHospitals(client);
      await client.query('COMMIT');
      console.log(`[seedRealIndoreHospitals] Done. Newly inserted real Indore hospitals: ${added}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
      await pool.end();
    }
  })();
}
