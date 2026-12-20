-- SehatRoute — Phase 4 Adjustments (Cost Intelligence, CareBasket & Quotations)
-- Safe, idempotent migration extending care_plans, care_plan_items, quotation_requests

-- 1. care_plans
ALTER TABLE care_plans
  ADD COLUMN IF NOT EXISTS facility_id UUID REFERENCES facilities(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS target_budget_inr NUMERIC(12, 2),
  ADD COLUMN IF NOT EXISTS notes TEXT;

-- 2. care_plan_items
ALTER TABLE care_plan_items
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'procedure',
  ADD COLUMN IF NOT EXISTS label TEXT,
  ADD COLUMN IF NOT EXISTS actual_inr NUMERIC(12, 2),
  ADD COLUMN IF NOT EXISTS price_source_type TEXT,
  ADD COLUMN IF NOT EXISTS evidence_level TEXT,
  ADD COLUMN IF NOT EXISTS due_date DATE;

-- Backfill label from title if needed
UPDATE care_plan_items SET label = title WHERE label IS NULL AND title IS NOT NULL;

ALTER TABLE care_plan_items DROP CONSTRAINT IF EXISTS care_plan_items_category_check;
ALTER TABLE care_plan_items
  ADD CONSTRAINT care_plan_items_category_check
  CHECK (category IN ('consultation', 'diagnostic', 'procedure', 'medicine', 'consumable', 'room', 'followup', 'travel', 'other'));

-- 3. quotation_requests
ALTER TABLE quotation_requests
  ADD COLUMN IF NOT EXISTS custom_service_label TEXT,
  ADD COLUMN IF NOT EXISTS preferred_ward TEXT NOT NULL DEFAULT 'semi_private',
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS inclusions_note TEXT,
  ADD COLUMN IF NOT EXISTS exclusions_note TEXT,
  ADD COLUMN IF NOT EXISTS responded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE quotation_requests DROP CONSTRAINT IF EXISTS quotation_requests_preferred_ward_check;
ALTER TABLE quotation_requests
  ADD CONSTRAINT quotation_requests_preferred_ward_check
  CHECK (preferred_ward IN ('general', 'semi_private', 'private', 'uniform'));

ALTER TABLE quotation_requests DROP CONSTRAINT IF EXISTS quotation_requests_status_check;
ALTER TABLE quotation_requests
  ADD CONSTRAINT quotation_requests_status_check
  CHECK (status IN ('requested', 'quoted', 'responded', 'declined', 'expired'));

CREATE INDEX IF NOT EXISTS idx_care_plans_user_status ON care_plans(user_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_care_plan_items_plan ON care_plan_items(care_plan_id, step_order);
CREATE INDEX IF NOT EXISTS idx_quotation_requests_patient ON quotation_requests(patient_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quotation_requests_facility ON quotation_requests(facility_id, status, created_at DESC);
