import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockQuery, mockConnect } = vi.hoisted(() => ({
  mockQuery: vi.fn(),
  mockConnect: vi.fn(),
}));

vi.mock('../src/config/db', () => ({
  pool: {
    query: (...args: unknown[]) => mockQuery(...args),
    connect: (...args: unknown[]) => mockConnect(...args),
  },
  checkDbConnection: vi.fn(async () => true),
}));

import { app } from '../src/index';
import { applyTaxAndDiscount } from '../src/modules/costs/costs.service';
import { scoreFacilityObjective } from '../src/modules/facilities/ranking';

function mockSession(
  userId: string,
  role: 'patient' | 'provider' | 'admin',
  linkedFacilityId: string | null = null,
) {
  mockQuery.mockResolvedValueOnce({
    rowCount: 1,
    rows: [
      {
        id: userId,
        full_name: `${role} User`,
        email: `${role}@test.local`,
        role,
        preferred_language: 'en',
        linked_facility_id: linkedFacilityId,
      },
    ],
  });
}

describe('Master Completion — Auth/CSRF, Location, Costs, Consults, Family & Reviews', () => {
  beforeEach(() => {
    mockQuery.mockReset();
    mockConnect.mockReset();
  });

  it('enforces CSRF origin check for cookie-authenticated mutations and logout session invalidation', async () => {
    const csrfRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', ['sr_session=tok1'])
      .set('Origin', 'https://evil.example.com');
    expect(csrfRes.status).toBe(403);
    expect(csrfRes.body.error).toBe('CSRF_ORIGIN_MISMATCH');

    mockSession('pat-1', 'patient');
    mockQuery
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // DELETE FROM sessions
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // audit log

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', ['sr_session=tok1']);
    expect(logoutRes.status).toBe(200);
    expect(
      mockQuery.mock.calls.some((c) => String(c[0]).includes('DELETE FROM sessions WHERE token_hash')),
    ).toBe(true);
  });

  it('rejects invalid coordinates (400) and never treats missing coordinates as 0 km', async () => {
    const badCoords = await request(app).get('/api/facilities/search?lat=999&lng=-250');
    expect(badCoords.status).toBe(400);

    const noDistanceScore = scoreFacilityObjective({
      requestedServiceCount: 1,
      matchedServiceCount: 1,
      distanceKm: null,
      maxDistanceKm: 10,
      hasUserLocation: false,
      expectedPriceInr: null,
      budgetMaxInr: null,
      peerMinPriceInr: null,
      evidenceLevel: 'none',
      priceStatus: 'unavailable',
      weights: { service: 35, price: 25, distance: 25, evidence: 15 },
    });
    expect(noDistanceScore.breakdown.distance).toBe(50);
  });

  it('computes cost estimator tax, discount, rounding, and zero preservation accurately', () => {
    expect(applyTaxAndDiscount(1000, 18, 80)).toBe(1100);
    expect(applyTaxAndDiscount(0, 18, 0)).toBe(0);
    expect(applyTaxAndDiscount(500, 0, 900)).toBe(0);
  });

  it('prevents provider self-booking and enforces appointment state transitions & rescheduling', async () => {
    // 1. Self-booking blocked
    const txSelf = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ id: 'slot-1', doctor_id: 'doc-1', facility_id: 'fac-1', doctor_user_id: 'prov-1' }],
        })
        .mockResolvedValueOnce({ rowCount: 0, rows: [] }), // ROLLBACK
      release: vi.fn(),
    };
    mockConnect.mockResolvedValueOnce(txSelf);
    mockSession('prov-1', 'provider', 'fac-1');

    const selfBook = await request(app)
      .post('/api/consultations/requests')
      .set('Cookie', ['sr_session=tok'])
      .send({
        slotId: '11111111-1111-4111-8111-111111111111',
        patientNameConfirmed: 'Test User',
        patientAgeConfirmed: 30,
        initiatedBy: 'patient',
        reasonSummary: 'Follow up',
      });
    expect(selfBook.status).toBe(400);
    expect(selfBook.body.error).toBe('SELF_BOOKING_NOT_ALLOWED');

    // 2. Invalid state transition completed -> accepted
    mockSession('prov-1', 'provider', 'fac-1');
    mockQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [{ id: 'cr-1', status: 'completed', slot_id: 'slot-1', patient_user_id: 'pat-1' }],
    });

    const invalidTrans = await request(app)
      .patch('/api/provider/consultations/cr-1')
      .set('Cookie', ['sr_session=tok'])
      .send({ status: 'accepted' });
    expect(invalidTrans.status).toBe(409);
    expect(invalidTrans.body.error).toBe('INVALID_STATE_TRANSITION');

    // 3. Reschedule frees old slot and books new slot
    const txResched = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rowCount: 0, rows: [] }) // BEGIN
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ id: 'cr-1', slot_id: 'slot-old', status: 'requested' }],
        })
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ id: 'slot-new', doctor_id: 'doc-1', facility_id: 'fac-1' }],
        })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // free old
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // book new
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ id: 'cr-1', slot_id: 'slot-new', status: 'rescheduled' }],
        })
        .mockResolvedValueOnce({ rowCount: 0, rows: [] }), // COMMIT
      release: vi.fn(),
    };
    mockConnect.mockResolvedValueOnce(txResched);
    mockSession('pat-1', 'patient');

    const resched = await request(app)
      .patch('/api/consultations/cr-1/reschedule')
      .set('Cookie', ['sr_session=tok'])
      .send({ slotId: 'slot-new' });
    expect(resched.status).toBe(200);
    expect(resched.body.request.status).toBe('rescheduled');
    expect(resched.body.request.slot_id).toBe('slot-new');
  });

  it('supports family invite rejection and blocks self-review / duplicate reviews', async () => {
    // Family invite reject
    mockSession('pat-2', 'patient');
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [{ id: 'fm-1', share_status: 'revoked', revoked_at: '2026-12-20T00:00:00Z' }],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [] });

    const rejectRes = await request(app)
      .patch('/api/family/fm-1/reject')
      .set('Cookie', ['sr_session=tok']);
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.member.share_status).toBe('revoked');

    // Self-review blocked
    mockSession('prov-1', 'provider', 'fac-1');
    mockQuery.mockResolvedValueOnce({
      rowCount: 1,
      rows: [
        {
          id: 'cr-1',
          facility_id: 'fac-1',
          doctor_id: 'doc-1',
          status: 'completed',
          doctor_user_id: 'prov-1',
        },
      ],
    });
    const selfRev = await request(app)
      .post('/api/reviews')
      .set('Cookie', ['sr_session=tok'])
      .send({
        consultation_request_id: 'cr-1',
        appointment_rating: 5,
        communication_rating: 5,
        billing_transparency_rating: 5,
        cleanliness_rating: 5,
        overall_rating: 5,
      });
    expect(selfRev.status).toBe(403);
    expect(selfRev.body.error).toBe('SELF_REVIEW_NOT_ALLOWED');

    // Duplicate review blocked
    mockSession('pat-1', 'patient');
    mockQuery
      .mockResolvedValueOnce({
        rowCount: 1,
        rows: [
          {
            id: 'cr-1',
            facility_id: 'fac-1',
            doctor_id: 'doc-1',
            status: 'completed',
            doctor_user_id: 'prov-1',
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 'rev-existing' }] });

    const dupRev = await request(app)
      .post('/api/reviews')
      .set('Cookie', ['sr_session=tok'])
      .send({
        consultation_request_id: 'cr-1',
        appointment_rating: 5,
        communication_rating: 5,
        billing_transparency_rating: 5,
        cleanliness_rating: 5,
        overall_rating: 5,
      });
    expect(dupRev.status).toBe(409);
    expect(dupRev.body.error).toBe('DUPLICATE_REVIEW');

    // Insufficient verified reviews flag when count === 0
    mockQuery.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    const emptyReviews = await request(app).get('/api/reviews/facility/fac-1');
    expect(emptyReviews.status).toBe(200);
    expect(emptyReviews.body.insufficientVerifiedReviews).toBe(true);
  });
});
