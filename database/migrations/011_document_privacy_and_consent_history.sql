-- SehatRoute — Additive Migration 011: Granular AI Consent History & Document AI Job Recheck
-- Safe for existing databases: additive only, preserves all existing user, document, and consent data.

-- 1. Immutable auditable consent history (retains every grant and revocation event)
CREATE TABLE IF NOT EXISTS consent_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('granted', 'revoked')),
  notice_version TEXT NOT NULL DEFAULT 'v1.0-2026',
  purpose_summary TEXT NOT NULL,
  external_provider TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_consent_history_user_purpose
  ON consent_history(user_id, purpose, created_at DESC);

-- 2. Tracked AI document jobs so pending/async jobs recheck active consent before execution
CREATE TABLE IF NOT EXISTS document_ai_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('document_ocr', 'document_analysis', 'bill_xray')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'running', 'completed', 'cancelled_consent_revoked', 'failed')
  ),
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_document_ai_jobs_user_status
  ON document_ai_jobs(user_id, status, created_at DESC);
