-- SehatRoute — Phase 7 Adjustments (Doctor Connect, Medical Vault & DPDP Privacy)
-- Safe, idempotent migration

-- 1. patient_profiles
ALTER TABLE patient_profiles
  ADD COLUMN IF NOT EXISTS age INTEGER,
  ADD COLUMN IF NOT EXISTS allergies_text TEXT,
  ADD COLUMN IF NOT EXISTS chronic_conditions_text TEXT;

-- 2. consultation_slots
ALTER TABLE consultation_slots
  ALTER COLUMN slot_start DROP NOT NULL,
  ALTER COLUMN slot_end DROP NOT NULL,
  ALTER COLUMN fee_inr DROP NOT NULL,
  ALTER COLUMN fee_inr DROP DEFAULT;

ALTER TABLE consultation_slots
  ADD COLUMN IF NOT EXISTS slot_date DATE,
  ADD COLUMN IF NOT EXISTS start_time TEXT,
  ADD COLUMN IF NOT EXISTS end_time TEXT,
  ADD COLUMN IF NOT EXISTS terms_note TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open',
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE consultation_slots DROP CONSTRAINT IF EXISTS consultation_slots_mode_check;
ALTER TABLE consultation_slots
  ADD CONSTRAINT consultation_slots_mode_check
  CHECK (mode IN ('in_person', 'teleconsult', 'video', 'audio'));

ALTER TABLE consultation_slots DROP CONSTRAINT IF EXISTS consultation_slots_status_check;
ALTER TABLE consultation_slots
  ADD CONSTRAINT consultation_slots_status_check
  CHECK (status IN ('open', 'booked', 'closed'));

-- 3. consultation_requests
ALTER TABLE consultation_requests
  ADD COLUMN IF NOT EXISTS patient_name_confirmed TEXT,
  ADD COLUMN IF NOT EXISTS patient_age_confirmed INTEGER,
  ADD COLUMN IF NOT EXISTS initiated_by TEXT NOT NULL DEFAULT 'patient',
  ADD COLUMN IF NOT EXISTS guardian_name TEXT,
  ADD COLUMN IF NOT EXISTS consent_recorded BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS consent_note TEXT,
  ADD COLUMN IF NOT EXISTS provider_note TEXT,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

ALTER TABLE consultation_requests DROP CONSTRAINT IF EXISTS consultation_requests_initiated_by_check;
ALTER TABLE consultation_requests
  ADD CONSTRAINT consultation_requests_initiated_by_check
  CHECK (initiated_by IN ('patient', 'caregiver'));

ALTER TABLE consultation_requests DROP CONSTRAINT IF EXISTS consultation_requests_status_check;
ALTER TABLE consultation_requests
  ADD CONSTRAINT consultation_requests_status_check
  CHECK (status IN ('requested', 'pending', 'accepted', 'confirmed', 'declined', 'completed', 'cancelled'));

-- 4. document_shares
ALTER TABLE document_shares
  ADD COLUMN IF NOT EXISTS consultation_request_id UUID REFERENCES consultation_requests(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS purpose_note TEXT;

-- 5. consent_records
ALTER TABLE consent_records
  ADD COLUMN IF NOT EXISTS purpose TEXT,
  ADD COLUMN IF NOT EXISTS notice_version TEXT NOT NULL DEFAULT 'v1.0-2026',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE consent_records SET purpose = consent_type WHERE purpose IS NULL AND consent_type IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_consent_records_user_purpose
  ON consent_records(user_id, purpose)
  WHERE purpose IS NOT NULL;

-- 6. notifications
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS link_route TEXT;

UPDATE notifications SET link_route = link_path WHERE link_route IS NULL AND link_path IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_consult_slots_status_date ON consultation_slots(status, slot_date);
CREATE INDEX IF NOT EXISTS idx_doc_shares_consult ON document_shares(consultation_request_id, revoked_at, expires_at);
