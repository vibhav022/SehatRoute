import { Request, Response, Router } from 'express';
import { pool } from '../../config/db';
import { requireAuth } from '../../middleware/auth';
import { logAuditEvent } from '../../services/audit';
import { REVIEW_DISCLAIMER, validateReviewSubmission } from './reviewRules';

export const reviewsRouter = Router();

// GET /api/reviews/facility/:facilityId
reviewsRouter.get('/facility/:facilityId', async (req: Request, res: Response) => {
  const facilityId = String(req.params.facilityId);
  try {
    const revRes = await pool.query(
      `SELECT
         r.id, r.appointment_rating, r.communication_rating,
         r.billing_transparency_rating, r.cleanliness_rating, r.overall_rating,
         r.comment, r.verified_visit, r.created_at,
         d.full_name AS doctor_name
       FROM reviews r
       LEFT JOIN doctors d ON d.id = r.doctor_id
       WHERE r.facility_id = $1 AND r.moderation_status = 'approved'
       ORDER BY r.created_at DESC`,
      [facilityId]
    );

    const rows = revRes.rows;
    const count = rows.length;
    const avg = (key: string) =>
      count > 0
        ? Math.round((rows.reduce((s, r) => s + Number(r[key] ?? 0), 0) / count) * 10) / 10
        : null;

    res.json({
      count,
      insufficientVerifiedReviews: count === 0,
      availabilityNote:
        count === 0 ? 'Insufficient verified reviews — aggregate rating unavailable.' : null,
      averages: {
        appointment: avg('appointment_rating'),
        communication: avg('communication_rating'),
        billingTransparency: avg('billing_transparency_rating'),
        cleanliness: avg('cleanliness_rating'),
        overall: avg('overall_rating'),
      },
      reviews: rows,
      disclaimer: REVIEW_DISCLAIMER,
    });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

// GET /api/reviews/eligible
reviewsRouter.get('/eligible', requireAuth, async (req: Request, res: Response) => {
  const facilityId = typeof req.query.facilityId === 'string' ? req.query.facilityId : null;
  try {
    const params: unknown[] = [req.user!.id];
    let facilityFilter = '';
    if (facilityId) {
      params.push(facilityId);
      facilityFilter = `AND cr.facility_id = $${params.length}`;
    }

    const result = await pool.query(
      `SELECT
         cr.id AS consultation_request_id, cr.facility_id, cr.doctor_id, cr.completed_at,
         d.full_name AS doctor_name, f.name AS facility_name
       FROM consultation_requests cr
       JOIN doctors d ON d.id = cr.doctor_id
       LEFT JOIN facilities f ON f.id = cr.facility_id
       LEFT JOIN reviews r ON r.consultation_request_id = cr.id
       WHERE cr.patient_user_id = $1
         AND cr.status = 'completed'
         AND r.id IS NULL
         ${facilityFilter}
       ORDER BY cr.completed_at DESC`,
      params
    );

    res.json({ eligibleVisits: result.rows });
  } catch {
    res.status(503).json({ error: 'DATABASE_UNAVAILABLE', dbAvailable: false });
  }
});

// POST /api/reviews
reviewsRouter.post('/', requireAuth, async (req: Request, res: Response) => {
  const consultId = req.body?.consultation_request_id;
  if (!consultId || typeof consultId !== 'string') {
    res.status(400).json({ error: 'consultation_request_id is required' });
    return;
  }

  const consultRes = await pool.query(
    `SELECT cr.id, cr.facility_id, cr.doctor_id, cr.status, d.user_id AS doctor_user_id
     FROM consultation_requests cr
     LEFT JOIN doctors d ON d.id = cr.doctor_id
     WHERE cr.id = $1 AND cr.patient_user_id = $2 LIMIT 1`,
    [consultId, req.user!.id]
  );

  if (!consultRes.rowCount) {
    res.status(403).json({
      error: 'VERIFIED_VISIT_REQUIRED',
      message: 'No matching completed consultation found for your account.',
    });
    return;
  }

  const consult = consultRes.rows[0];
  if (consult.doctor_user_id && consult.doctor_user_id === req.user!.id) {
    res.status(403).json({
      error: 'SELF_REVIEW_NOT_ALLOWED',
      message: 'Providers cannot review their own consultations.',
    });
    return;
  }

  const existingReview = await pool.query(
    `SELECT id FROM reviews WHERE consultation_request_id = $1 LIMIT 1`,
    [consult.id]
  );
  if (existingReview.rowCount && existingReview.rowCount > 0) {
    res.status(409).json({
      error: 'DUPLICATE_REVIEW',
      message: 'A review has already been submitted for this consultation.',
    });
    return;
  }
  const check = validateReviewSubmission(req.body, consult.status);
  if (!check.ok) {
    res.status(check.code === 'VERIFIED_VISIT_REQUIRED' ? 403 : 400).json({
      error: check.code,
      message: check.error,
    });
    return;
  }

  const inserted = await pool.query(
    `INSERT INTO reviews
      (patient_user_id, facility_id, doctor_id, consultation_request_id,
       rating, verified_visit, is_verified_visit,
       appointment_rating, communication_rating, billing_transparency_rating,
       cleanliness_rating, overall_rating, comment, moderation_status)
     VALUES ($1, $2, $3, $4, $5, TRUE, TRUE, $6, $7, $8, $9, $5, $10, 'pending')
     RETURNING *`,
    [
      req.user!.id,
      consult.facility_id,
      consult.doctor_id,
      consult.id,
      check.data.overall_rating,
      check.data.appointment_rating,
      check.data.communication_rating,
      check.data.billing_transparency_rating,
      check.data.cleanliness_rating,
      check.scrubbedComment,
    ]
  );

  await logAuditEvent({
    actorUserId: req.user!.id,
    actorRole: req.user!.role,
    action: 'review.submitted',
    resourceType: 'review',
    resourceId: inserted.rows[0].id,
    metadata: { facility_id: consult.facility_id, moderation_status: 'pending' },
    ipAddress: req.ip,
  });

  res.status(201).json({
    review: inserted.rows[0],
    disclaimer: REVIEW_DISCLAIMER,
  });
});
