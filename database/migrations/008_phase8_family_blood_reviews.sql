-- SehatRoute — Phase 8 Adjustments (Family Care, Blood Connect & Verified Reviews)
-- Safe, idempotent migration

-- 1. family_members
ALTER TABLE family_members
  ADD COLUMN IF NOT EXISTS is_adult BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS linked_email TEXT,
  ADD COLUMN IF NOT EXISTS linked_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS share_status TEXT NOT NULL DEFAULT 'pending_consent',
  ADD COLUMN IF NOT EXISTS allowed_scopes_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS consented_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE family_members DROP CONSTRAINT IF EXISTS family_members_share_status_check;
ALTER TABLE family_members
  ADD CONSTRAINT family_members_share_status_check
  CHECK (share_status IN ('dependent_managed', 'pending_consent', 'active', 'revoked'));

-- 2. family_shared_items
CREATE TABLE IF NOT EXISTS family_shared_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_member_id UUID NOT NULL REFERENCES family_members(id) ON DELETE CASCADE,
  owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('care_plan', 'document')),
  item_id TEXT NOT NULL,
  label TEXT NOT NULL,
  shared_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (family_member_id, item_type, item_id)
);

-- 3. blood_bank_records
ALTER TABLE blood_bank_records
  ALTER COLUMN blood_group DROP NOT NULL,
  ALTER COLUMN phone DROP NOT NULL;

ALTER TABLE blood_bank_records
  ADD COLUMN IF NOT EXISTS name TEXT,
  ADD COLUMN IF NOT EXISTS is_demo_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS district TEXT,
  ADD COLUMN IF NOT EXISTS state_name TEXT,
  ADD COLUMN IF NOT EXISTS city_tier TEXT NOT NULL DEFAULT 'Y',
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS eraktkosh_id TEXT,
  ADD COLUMN IF NOT EXISTS components_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS source_name TEXT,
  ADD COLUMN IF NOT EXISTS source_url TEXT,
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS last_updated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE blood_bank_records SET name = bank_name WHERE name IS NULL AND bank_name IS NOT NULL;
UPDATE blood_bank_records SET state_name = state WHERE state_name IS NULL AND state IS NOT NULL;
UPDATE blood_bank_records SET source_name = source_label WHERE source_name IS NULL AND source_label IS NOT NULL;

ALTER TABLE blood_bank_records DROP CONSTRAINT IF EXISTS blood_bank_records_verification_status_check;
ALTER TABLE blood_bank_records
  ADD CONSTRAINT blood_bank_records_verification_status_check
  CHECK (verification_status IN ('verified', 'pending', 'needs_refresh', 'rejected'));

-- 4. voluntary_donors
ALTER TABLE voluntary_donors
  ALTER COLUMN state DROP NOT NULL;

ALTER TABLE voluntary_donors
  ADD COLUMN IF NOT EXISTS display_name TEXT,
  ADD COLUMN IF NOT EXISTS pincode TEXT,
  ADD COLUMN IF NOT EXISTS consent_to_share_contact BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS consent_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS masked_contact_hint TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_voluntary_donors_user_unique ON voluntary_donors(user_id);

-- 5. reviews
ALTER TABLE reviews
  ALTER COLUMN rating DROP NOT NULL;

ALTER TABLE reviews
  ADD COLUMN IF NOT EXISTS verified_visit BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS appointment_rating INTEGER CHECK (appointment_rating BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS communication_rating INTEGER CHECK (communication_rating BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS billing_transparency_rating INTEGER CHECK (billing_transparency_rating BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS cleanliness_rating INTEGER CHECK (cleanliness_rating BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS overall_rating INTEGER CHECK (overall_rating BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS moderated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS moderation_note TEXT;

ALTER TABLE reviews DROP CONSTRAINT IF EXISTS reviews_moderation_status_check;
ALTER TABLE reviews
  ADD CONSTRAINT reviews_moderation_status_check
  CHECK (moderation_status IN ('pending', 'approved', 'rejected', 'flagged'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_consult_req_unique
  ON reviews(consultation_request_id)
  WHERE consultation_request_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_family_members_owner ON family_members(primary_user_id, share_status);
CREATE INDEX IF NOT EXISTS idx_blood_banks_city_status ON blood_bank_records(city, verification_status);
