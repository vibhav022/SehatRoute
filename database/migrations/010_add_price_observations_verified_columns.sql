-- SehatRoute — Additive Migration 010
-- Fixes missing verified_by and verified_at columns on price_observations
-- expected by seed.ts and admin.routes.ts (omitted from 002_phase1_adjustments.sql).
-- Safe for existing databases: additive only, preserves all existing user/provider data.

ALTER TABLE price_observations
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

-- Backfill from initial schema review columns if any historical rows were reviewed via reviewed_by_user_id
UPDATE price_observations
SET
  verified_by = COALESCE(verified_by, reviewed_by_user_id),
  verified_at = COALESCE(verified_at, reviewed_at)
WHERE (verified_by IS NULL AND reviewed_by_user_id IS NOT NULL)
   OR (verified_at IS NULL AND reviewed_at IS NOT NULL);
