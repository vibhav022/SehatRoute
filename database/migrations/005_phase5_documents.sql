-- SehatRoute — Phase 5 Adjustments (BillXray, Prescription Scanner & Lab Summarizer)
-- Safe, idempotent migration extending documents

ALTER TABLE documents
  ALTER COLUMN storage_key DROP NOT NULL,
  ALTER COLUMN file_size_bytes SET DEFAULT 0;

ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS is_demo_sample BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS ai_mode TEXT NOT NULL DEFAULT 'fallback',
  ADD COLUMN IF NOT EXISTS redaction_note TEXT,
  ADD COLUMN IF NOT EXISTS analysis_json JSONB,
  ADD COLUMN IF NOT EXISTS applicability_context_json JSONB;

ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_doc_type_check;
ALTER TABLE documents
  ADD CONSTRAINT documents_doc_type_check
  CHECK (doc_type IN (
    'hospital_estimate',
    'hospital_bill',
    'bill',
    'prescription',
    'lab_report',
    'discharge_summary',
    'insurance_card',
    'other'
  ));

ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_ocr_status_check;
ALTER TABLE documents
  ADD CONSTRAINT documents_ocr_status_check
  CHECK (ocr_status IN ('uploaded', 'pending', 'processing', 'extracted', 'confirmed', 'failed'));

ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_language_check;
ALTER TABLE documents
  ADD CONSTRAINT documents_language_check
  CHECK (language IN ('en', 'hi'));

ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_ai_mode_check;
ALTER TABLE documents
  ADD CONSTRAINT documents_ai_mode_check
  CHECK (ai_mode IN ('gemini', 'fallback', 'manual_required', 'demo_preset'));

CREATE INDEX IF NOT EXISTS idx_documents_user_created ON documents(user_id, created_at DESC);
