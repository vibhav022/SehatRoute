-- 013_sehatroute_global.sql
-- SehatRoute Global: International Medical Travel, Quotations, Travel/Visa Concierge & Operations

ALTER TABLE facilities
  ADD COLUMN IF NOT EXISTS international_desk_available BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS partnership_status TEXT NOT NULL DEFAULT 'directory_only',
  ADD COLUMN IF NOT EXISTS accreditation_valid_until DATE;

CREATE TABLE IF NOT EXISTS global_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  case_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  country_of_residence TEXT NOT NULL,
  nationality TEXT NOT NULL,
  preferred_language TEXT NOT NULL DEFAULT 'en',
  time_zone TEXT NOT NULL DEFAULT 'UTC',
  specialty TEXT NOT NULL,
  procedure_name TEXT,
  medical_summary TEXT NOT NULL,
  previous_diagnosis TEXT,
  preferred_city TEXT,
  timeline TEXT,
  budget_amount NUMERIC(14, 2),
  budget_currency TEXT NOT NULL DEFAULT 'USD',
  accompanying_persons INTEGER NOT NULL DEFAULT 0,
  travel_flexibility TEXT,
  accessibility_needs TEXT,
  accommodation_preference TEXT,
  preferred_contact_method TEXT NOT NULL DEFAULT 'email',
  home_country_estimate_amount NUMERIC(14, 2),
  home_country_estimate_currency TEXT DEFAULT 'USD',
  home_country_estimate_source TEXT,
  status TEXT NOT NULL DEFAULT 'enquiry_received',
  selected_facility_id UUID REFERENCES facilities(id) ON DELETE SET NULL,
  assigned_coordinator_id UUID REFERENCES users(id) ON DELETE SET NULL,
  consent_granted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_global_cases_user_id ON global_cases(user_id);
CREATE INDEX IF NOT EXISTS idx_global_cases_status ON global_cases(status);
CREATE INDEX IF NOT EXISTS idx_global_cases_facility ON global_cases(selected_facility_id);

CREATE TABLE IF NOT EXISTS global_case_timeline (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES global_cases(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT,
  updated_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_global_case_timeline_case ON global_case_timeline(case_id, created_at DESC);

CREATE TABLE IF NOT EXISTS global_quotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES global_cases(id) ON DELETE CASCADE,
  facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  specialist_name TEXT,
  procedure_name TEXT NOT NULL,
  treatment_plan TEXT,
  hospital_charges_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  diagnostics_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  medications_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  consumables_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  taxes_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  sehatroute_fee_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  flights_estimate_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  accommodation_estimate_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  transfers_estimate_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  other_expenses_inr NUMERIC(14, 2) NOT NULL DEFAULT 0,
  room_category TEXT,
  stay_days INTEGER,
  included_services TEXT,
  excluded_services TEXT,
  additional_expenses_note TEXT,
  validity_date DATE,
  confirmation_status TEXT NOT NULL DEFAULT 'provisional',
  created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_global_quotations_case ON global_quotations(case_id);
CREATE INDEX IF NOT EXISTS idx_global_quotations_facility ON global_quotations(facility_id);

CREATE TABLE IF NOT EXISTS global_travel_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES global_cases(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  provider_or_vendor TEXT,
  booking_reference TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  scheduled_at TIMESTAMPTZ,
  amount_inr NUMERIC(14, 2),
  currency TEXT DEFAULT 'INR',
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_global_travel_items_case ON global_travel_items(case_id);

CREATE TABLE IF NOT EXISTS global_visa_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL UNIQUE REFERENCES global_cases(id) ON DELETE CASCADE,
  nationality TEXT NOT NULL,
  visa_type TEXT NOT NULL DEFAULT 'medical_evisa',
  govt_application_ref TEXT,
  hospital_invitation_status TEXT NOT NULL DEFAULT 'not_requested',
  checklist_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'not_started',
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS global_case_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES global_cases(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  shared_with_facility_id UUID REFERENCES facilities(id) ON DELETE SET NULL,
  authorized_by_patient BOOLEAN NOT NULL DEFAULT FALSE,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(case_id, document_id, shared_with_facility_id)
);

CREATE TABLE IF NOT EXISTS global_case_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES global_cases(id) ON DELETE CASCADE,
  sender_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  sender_role TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_global_case_messages_case ON global_case_messages(case_id, created_at ASC);
