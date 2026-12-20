-- SehatRoute — Phase 1 Adjustments (Data Foundation)
-- Safe, idempotent migration building on 001_initial_schema.sql

-- 1. users: link provider accounts to their facility
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS linked_facility_id UUID REFERENCES facilities(id) ON DELETE SET NULL;

-- 2. facilities: demo flag, accreditation tier, verification metadata, needs_refresh status
ALTER TABLE facilities
  ADD COLUMN IF NOT EXISTS is_demo_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS accreditation TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE facilities DROP CONSTRAINT IF EXISTS facilities_accreditation_check;
ALTER TABLE facilities
  ADD CONSTRAINT facilities_accreditation_check
  CHECK (accreditation IN ('nabh_nabl', 'non_nabh', 'super_specialty', 'unknown'));

ALTER TABLE facilities DROP CONSTRAINT IF EXISTS facilities_verification_status_check;
ALTER TABLE facilities
  ADD CONSTRAINT facilities_verification_status_check
  CHECK (verification_status IN ('verified', 'pending', 'flagged', 'rejected', 'needs_refresh'));

-- 3. doctors: demo flag, verification metadata, needs_refresh status
ALTER TABLE doctors
  ADD COLUMN IF NOT EXISTS is_demo_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE doctors DROP CONSTRAINT IF EXISTS doctors_verification_status_check;
ALTER TABLE doctors
  ADD CONSTRAINT doctors_verification_status_check
  CHECK (verification_status IN ('verified', 'pending', 'flagged', 'rejected', 'needs_refresh'));

-- 4. services: internal code, verified cghs_code, Hindi name, ward/super-specialty rules
ALTER TABLE services
  ADD COLUMN IF NOT EXISTS code TEXT,
  ADD COLUMN IF NOT EXISTS cghs_code TEXT,
  ADD COLUMN IF NOT EXISTS standard_name_hi TEXT,
  ADD COLUMN IF NOT EXISTS ward_adjusts BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS super_specialty_applies BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS stay_days_cap INTEGER;

CREATE UNIQUE INDEX IF NOT EXISTS idx_services_code_unique ON services(code) WHERE code IS NOT NULL;

-- 5. price_sources: effective_date and applicability_note
ALTER TABLE price_sources
  ADD COLUMN IF NOT EXISTS effective_date DATE,
  ADD COLUMN IF NOT EXISTS applicability_note TEXT;

-- 6. price_observations: ward_scope, accreditation_scope, cghs flag, audit/expiry fields
ALTER TABLE price_observations
  ADD COLUMN IF NOT EXISTS ward_scope TEXT NOT NULL DEFAULT 'uniform',
  ADD COLUMN IF NOT EXISTS accreditation_scope TEXT,
  ADD COLUMN IF NOT EXISTS cghs_eligible_assumed BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE price_observations DROP CONSTRAINT IF EXISTS price_observations_ward_scope_check;
ALTER TABLE price_observations
  ADD CONSTRAINT price_observations_ward_scope_check
  CHECK (ward_scope IN ('general', 'semi_private', 'private', 'uniform'));
