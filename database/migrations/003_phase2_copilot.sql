-- SehatRoute — Phase 2 Adjustments (CareCost Copilot)
-- Safe, idempotent migration extending copilot_sessions

ALTER TABLE copilot_sessions
  ADD COLUMN IF NOT EXISTS guest_token TEXT,
  ADD COLUMN IF NOT EXISTS intent TEXT NOT NULL DEFAULT 'general_info',
  ADD COLUMN IF NOT EXISTS condition_type TEXT NOT NULL DEFAULT 'unspecified',
  ADD COLUMN IF NOT EXISTS extracted_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS confirmed_json JSONB,
  ADD COLUMN IF NOT EXISTS location_json JSONB,
  ADD COLUMN IF NOT EXISTS emergency_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS ai_mode TEXT NOT NULL DEFAULT 'fallback',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE copilot_sessions DROP CONSTRAINT IF EXISTS copilot_sessions_condition_type_check;
ALTER TABLE copilot_sessions
  ADD CONSTRAINT copilot_sessions_condition_type_check
  CHECK (condition_type IN ('symptom', 'reported_diagnosis', 'routine_test', 'unspecified'));

ALTER TABLE copilot_sessions DROP CONSTRAINT IF EXISTS copilot_sessions_ai_mode_check;
ALTER TABLE copilot_sessions
  ADD CONSTRAINT copilot_sessions_ai_mode_check
  CHECK (ai_mode IN ('gemini', 'fallback', 'emergency_rule'));

ALTER TABLE copilot_sessions DROP CONSTRAINT IF EXISTS copilot_sessions_status_check;
ALTER TABLE copilot_sessions
  ADD CONSTRAINT copilot_sessions_status_check
  CHECK (status IN ('active', 'confirmed', 'escalated'));

CREATE INDEX IF NOT EXISTS idx_copilot_sessions_user ON copilot_sessions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_copilot_sessions_guest ON copilot_sessions(guest_token) WHERE guest_token IS NOT NULL;
