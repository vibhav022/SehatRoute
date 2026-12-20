-- SehatRoute — Phase 6 Adjustments (Government Schemes & Verified NGO Directory)
-- Safe, idempotent migration extending schemes and ngo_programmes

-- 1. schemes
ALTER TABLE schemes
  ADD COLUMN IF NOT EXISTS code TEXT,
  ADD COLUMN IF NOT EXISTS name_hi TEXT,
  ADD COLUMN IF NOT EXISTS jurisdiction TEXT,
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'health_cover',
  ADD COLUMN IF NOT EXISTS max_cover_inr NUMERIC(12, 2),
  ADD COLUMN IF NOT EXISTS cover_scope_summary TEXT,
  ADD COLUMN IF NOT EXISTS cover_scope_summary_hi TEXT,
  ADD COLUMN IF NOT EXISTS opd_covered BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS eligibility_rules_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS exclusions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS documents_required_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS helpline TEXT,
  ADD COLUMN IF NOT EXISTS source_label TEXT,
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE schemes SET jurisdiction = level WHERE jurisdiction IS NULL AND level IS NOT NULL;
UPDATE schemes SET max_cover_inr = coverage_limit_inr WHERE max_cover_inr IS NULL AND coverage_limit_inr IS NOT NULL;
UPDATE schemes SET cover_scope_summary = summary WHERE cover_scope_summary IS NULL AND summary IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_schemes_code_unique ON schemes(code) WHERE code IS NOT NULL;

ALTER TABLE schemes DROP CONSTRAINT IF EXISTS schemes_jurisdiction_check;
ALTER TABLE schemes
  ADD CONSTRAINT schemes_jurisdiction_check
  CHECK (jurisdiction IN ('central', 'state'));

ALTER TABLE schemes DROP CONSTRAINT IF EXISTS schemes_category_check;
ALTER TABLE schemes
  ADD CONSTRAINT schemes_category_check
  CHECK (category IN ('health_cover', 'critical_illness_grant', 'relief_fund'));

ALTER TABLE schemes DROP CONSTRAINT IF EXISTS schemes_verification_status_check;
ALTER TABLE schemes
  ADD CONSTRAINT schemes_verification_status_check
  CHECK (verification_status IN ('verified', 'pending', 'needs_refresh', 'outdated', 'archived'));

-- 2. ngo_programmes
ALTER TABLE ngo_programmes
  ADD COLUMN IF NOT EXISTS org_name TEXT,
  ADD COLUMN IF NOT EXISTS is_demo_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS state_name TEXT,
  ADD COLUMN IF NOT EXISTS assistance_type TEXT NOT NULL DEFAULT 'financial_aid',
  ADD COLUMN IF NOT EXISTS conditions_supported TEXT,
  ADD COLUMN IF NOT EXISTS eligibility_conditions TEXT,
  ADD COLUMN IF NOT EXISTS documents_required_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS contact_info TEXT,
  ADD COLUMN IF NOT EXISTS official_url TEXT,
  ADD COLUMN IF NOT EXISTS last_confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE ngo_programmes SET org_name = organization_name WHERE org_name IS NULL AND organization_name IS NOT NULL;

ALTER TABLE ngo_programmes DROP CONSTRAINT IF EXISTS ngo_programmes_assistance_type_check;
ALTER TABLE ngo_programmes
  ADD CONSTRAINT ngo_programmes_assistance_type_check
  CHECK (assistance_type IN ('financial_aid', 'diagnostics_support', 'medicines_support', 'patient_navigation', 'accommodation'));

ALTER TABLE ngo_programmes DROP CONSTRAINT IF EXISTS ngo_programmes_verification_status_check;
ALTER TABLE ngo_programmes
  ADD CONSTRAINT ngo_programmes_verification_status_check
  CHECK (verification_status IN ('verified', 'pending', 'needs_refresh', 'outdated', 'rejected'));

CREATE INDEX IF NOT EXISTS idx_schemes_status_jurisdiction ON schemes(verification_status, jurisdiction);
CREATE INDEX IF NOT EXISTS idx_ngos_status_state ON ngo_programmes(verification_status, state_name);
