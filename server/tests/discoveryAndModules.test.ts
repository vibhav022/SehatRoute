import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { validateTelemedicineGuidelines } from '../src/modules/consults/consultRules';
import { calculateDistanceKm, scoreFacilityObjective } from '../src/modules/facilities/ranking';
import {
  canShareItemWithMember,
  resolveInitialFamilyShareStatus,
} from '../src/modules/family/familyRules';
import { validateReviewSubmission } from '../src/modules/reviews/reviewRules';
import { clearGeocodeCacheForTest, geocodeLocation } from '../src/services/geocoding';

const mockQuery = vi.fn();

vi.mock('../src/config/db', () => ({
  pool: {
    query: (...args: unknown[]) => mockQuery(...args),
    connect: vi.fn(),
  },
  checkDbConnection: vi.fn().mockResolvedValue(true),
}));

import { app } from '../src/index';

describe('Doctor Location Discovery, Geocoding, Family, Blood, Quotes & Reviews', () => {
  beforeEach(() => {
    mockQuery.mockReset();
    clearGeocodeCacheForTest();
  });

  it('geocodes manual city/area/PIN via Nominatim and caches results without inventing coordinates', async () => {
    const fakeFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ lat: '22.7196', lon: '75.8577', display_name: 'Indore, MP, India' }],
    });

    const first = await geocodeLocation('Indore', 'Vijay Nagar', '452010', fakeFetch as unknown as typeof fetch);
    expect(first.ok).toBe(true);
    expect(first.lat).toBe(22.7196);
    expect(first.cached).toBe(false);

    const second = await geocodeLocation('Indore', 'Vijay Nagar', '452010', fakeFetch as unknown as typeof fetch);
    expect(second.cached).toBe(true);
    expect(fakeFetch).toHaveBeenCalledTimes(1);

    const failFetch = vi.fn().mockRejectedValue(new Error('network down'));
    const failed = await geocodeLocation('UnknownCity', undefined, undefined, failFetch as unknown as typeof fetch);
    expect(failed.ok).toBe(false);
    expect(failed.lat).toBeNull();
  });

  it('calculates doctor distance from linked facility coordinates, filters maxDistanceKm, and sorts', async () => {
    mockQuery.mockResolvedValueOnce({
      rowCount: 3,
      rows: [
        {
          id: 'd1',
          full_name: 'Dr. Far',
          registration_no: 'MP-1',
          state_medical_council: 'MPMC',
          qualification: 'MD',
          specialty: 'Cardiology',
          facility_lat: 22.79,
          facility_lng: 75.95,
        },
        {
          id: 'd2',
          full_name: 'Dr. Near',
          registration_no: 'MP-2',
          state_medical_council: 'MPMC',
          qualification: 'MD',
          specialty: 'Cardiology',
          facility_lat: 22.721,
          facility_lng: 75.859,
        },
        {
          id: 'd3',
          full_name: 'Dr. NoCoords',
          registration_no: 'MP-3',
          state_medical_council: 'MPMC',
          qualification: 'MBBS',
          specialty: 'General Medicine',
          facility_lat: null,
          facility_lng: null,
        },
      ],
    });

    const res = await request(app).get(
      '/api/doctors/search?lat=22.7196&lng=75.8577&maxDistanceKm=5&sortBy=distance'
    );
    expect(res.status).toBe(200);
    expect(res.body.doctors).toHaveLength(1);
    expect(res.body.doctors[0].full_name).toBe('Dr. Near');
    expect(res.body.doctors[0].distanceKm).toBeLessThan(1);
  });

  it('validates Haversine distance and objective ranking without demographic bias', () => {
    expect(calculateDistanceKm(22.7533, 75.8937, 22.7185, 75.8548)).toBe(5.6);
    const ranked = scoreFacilityObjective({
      id: 'f1',
      name: 'Demo',
      matchedServicesCount: 1,
      requestedServicesCount: 1,
      specialtyMatched: true,
      hasSpecialtyFilter: false,
      expectedInr: null,
      priceStatus: 'unavailable',
      evidenceLevel: 'none',
      distanceKm: null,
    });
    expect(ranked.warnings).toContain('Price unavailable — request quotation');
  });

  it('enforces Telemedicine, Family opt-in, Blood donor consent, and Verified Review rules', () => {
    const minorBlocked = validateTelemedicineGuidelines({
      slotId: '00000000-0000-0000-0000-000000000001',
      patientNameConfirmed: 'Aarav',
      patientAgeConfirmed: 14,
      initiatedBy: 'patient',
      guardianName: null,
      consentRecorded: true,
      reasonSummary: 'Fever',
      attachDocumentIds: [],
      shareTtlHours: 72,
    });
    expect(minorBlocked.ok).toBe(false);

    const adultInit = resolveInitialFamilyShareStatus({
      member_name: 'Riya',
      relationship: 'spouse',
      is_adult: true,
      allowed_scopes: ['care_plans'],
      guardian_responsibility_confirmed: false,
    });
    expect(adultInit.ok && adultInit.shareStatus).toBe('pending_consent');
    expect(canShareItemWithMember('pending_consent', null, ['care_plans'], 'care_plan').ok).toBe(
      false
    );

    const reviewBlocked = validateReviewSubmission(
      {
        consultation_request_id: '00000000-0000-0000-0000-000000000001',
        appointment_rating: 5,
        communication_rating: 5,
        billing_transparency_rating: 5,
        cleanliness_rating: 5,
        overall_rating: 5,
      },
      'requested'
    );
    expect(reviewBlocked.ok).toBe(false);
  });

  it('enforces blood donor consent on POST /api/blood/donors/register', async () => {
    mockQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: 'u-1',
          full_name: 'Donor',
          email: 'd@test.com',
          role: 'patient',
          preferred_language: 'en',
          linked_facility_id: null,
        },
      ],
    });

    const res = await request(app)
      .post('/api/blood/donors/register')
      .set('Cookie', ['sr_session=dtok'])
      .send({
        display_name: 'Donor',
        blood_group: 'O+',
        city: 'Indore',
        consent_to_share_contact: false,
        masked_contact_hint: '••••••3210',
      });
    expect(res.status).toBe(400);
  });

  it('creates quotation request for authenticated patient', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'u-1',
            full_name: 'Patient',
            email: 'p@test.com',
            role: 'patient',
            preferred_language: 'en',
            linked_facility_id: null,
          },
        ],
      })
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 'q-1', status: 'requested' }],
      })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });

    const res = await request(app)
      .post('/api/quotations')
      .set('Cookie', ['sr_session=ptok'])
      .send({
        facility_id: '00000000-0000-0000-0000-000000000001',
        preferred_ward: 'semi_private',
      });
    expect(res.status).toBe(201);
    expect(res.body.quotation.status).toBe('requested');
  });
});
