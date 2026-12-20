-- SehatRoute — Additive Migration 012: Granular Document Extraction States
-- Expands documents_ocr_status_check to support honest partial/unreadable/failed/manual states
-- without fabricating extraction success. Preserves all existing document rows.

ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_ocr_status_check;
ALTER TABLE documents
  ADD CONSTRAINT documents_ocr_status_check
  CHECK (ocr_status IN (
    'uploaded',
    'pending',
    'processing',
    'extracted',
    'partially_extracted',
    'unreadable',
    'extraction_failed',
    'requires_manual_entry',
    'requires_verification',
    'confirmed',
    'failed'
  ));
