-- ============================================================
-- GT Dental Clinic – Supabase Migration
-- Run this in Supabase SQL Editor (Dashboard > SQL Editor)
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── Enums ───────────────────────────────────────────────────────────────────

CREATE TYPE staff_role AS ENUM ('RECEPTIONIST', 'ASSISTANT', 'DENTIST', 'ADMIN');
CREATE TYPE appointment_type AS ENUM (
  'CONSULTATION','CLEANING','EXTRACTION','FILLING',
  'XRAY','FOLLOWUP','ROOT_CANAL','CROWN_BRIDGE','OTHER'
);
CREATE TYPE appointment_status AS ENUM (
  'SCHEDULED','CONFIRMED','IN_PROGRESS','COMPLETED','CANCELLED','NO_SHOW'
);
CREATE TYPE tooth_surface AS ENUM ('MESIAL','DISTAL','OCCLUSAL','BUCCAL','LINGUAL');
CREATE TYPE tooth_condition AS ENUM ('HEALTHY','CARIES','FILLED','CROWN','MISSING','IMPLANT','WATCH');
CREATE TYPE file_type AS ENUM ('XRAY','CONSENT','REFERRAL','LAB','OTHER');
CREATE TYPE invoice_status AS ENUM ('DRAFT','ISSUED','PAID','CANCELLED');
CREATE TYPE audit_action AS ENUM ('CREATE','UPDATE','DELETE');
CREATE TYPE patient_sex AS ENUM ('MALE','FEMALE','OTHER');
CREATE TYPE request_status AS ENUM ('PENDING','APPROVED','REJECTED');

-- ─── Staff Table (managed by Admin) ──────────────────────────────────────────

CREATE TABLE staff (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_user_id  UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  name          TEXT NOT NULL,
  email         TEXT UNIQUE NOT NULL,
  role          staff_role NOT NULL,
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Customer Profiles (1 per email + 1 per phone) ───────────────────────────

CREATE TABLE customer_profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name     TEXT NOT NULL,
  phone         TEXT UNIQUE NOT NULL,  -- enforces 1 account per phone number
  email         TEXT UNIQUE NOT NULL,  -- enforces 1 account per Gmail
  patient_id    UUID,                  -- linked by staff after approval
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Patients ─────────────────────────────────────────────────────────────────

CREATE TABLE patients (
  id                     UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  first_name             TEXT NOT NULL,
  last_name              TEXT NOT NULL,
  date_of_birth          DATE NOT NULL,
  sex                    patient_sex NOT NULL,
  phone                  TEXT NOT NULL,
  email                  TEXT,
  address                TEXT,
  emergency_contact_name  TEXT,
  emergency_contact_phone TEXT,
  customer_profile_id    UUID REFERENCES customer_profiles(id),
  created_at             TIMESTAMPTZ DEFAULT NOW(),
  updated_at             TIMESTAMPTZ DEFAULT NOW()
);

-- Add FK from customer_profiles to patients
ALTER TABLE customer_profiles
  ADD CONSTRAINT fk_patient FOREIGN KEY (patient_id) REFERENCES patients(id);

-- ─── Medical History ─────────────────────────────────────────────────────────

CREATE TABLE medical_history (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id           UUID UNIQUE NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  allergies            TEXT[] DEFAULT '{}',
  current_medications  TEXT[] DEFAULT '{}',
  chronic_conditions   TEXT[] DEFAULT '{}',
  notes                TEXT,
  last_updated_by      UUID REFERENCES staff(id),
  updated_at           TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Appointments ─────────────────────────────────────────────────────────────

CREATE TABLE appointments (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id       UUID NOT NULL REFERENCES patients(id),
  dentist_id       UUID NOT NULL REFERENCES staff(id),
  assistant_id     UUID REFERENCES staff(id),
  scheduled_at     TIMESTAMPTZ NOT NULL,
  duration_minutes INT DEFAULT 30,
  appointment_type appointment_type NOT NULL,
  status           appointment_status DEFAULT 'SCHEDULED',
  room             TEXT,
  notes            TEXT,
  created_by       UUID REFERENCES staff(id),
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_appointments_scheduled ON appointments(scheduled_at);
CREATE INDEX idx_appointments_dentist ON appointments(dentist_id, scheduled_at);

-- ─── Appointment Requests (from Customer Portal) ─────────────────────────────

CREATE TABLE appointment_requests (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id      UUID NOT NULL REFERENCES customer_profiles(id) ON DELETE CASCADE,
  preferred_date   DATE NOT NULL,
  preferred_time   TIME NOT NULL,
  appointment_type TEXT NOT NULL,
  notes            TEXT,
  status           request_status DEFAULT 'PENDING',
  reviewed_by      UUID REFERENCES staff(id),
  appointment_id   UUID REFERENCES appointments(id), -- set when approved
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Messages (Customer <-> Clinic) ──────────────────────────────────────────

CREATE TABLE messages (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id  UUID NOT NULL REFERENCES customer_profiles(id) ON DELETE CASCADE,
  sender_id    UUID NOT NULL REFERENCES auth.users(id),
  sender_type  TEXT NOT NULL CHECK (sender_type IN ('customer', 'staff')),
  content      TEXT NOT NULL,
  is_read      BOOLEAN DEFAULT FALSE,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_messages_customer ON messages(customer_id, created_at);

-- ─── Treatment Notes ─────────────────────────────────────────────────────────

CREATE TABLE treatment_notes (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  appointment_id   UUID NOT NULL REFERENCES appointments(id),
  patient_id       UUID NOT NULL REFERENCES patients(id),
  authored_by      UUID NOT NULL REFERENCES staff(id),
  content          TEXT NOT NULL,
  tooth_numbers    INT[] DEFAULT '{}',
  procedure_codes  TEXT[] DEFAULT '{}',
  is_internal_only BOOLEAN DEFAULT FALSE,
  is_signed_off    BOOLEAN DEFAULT FALSE,
  signed_off_at    TIMESTAMPTZ,
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notes_patient ON treatment_notes(patient_id);

-- ─── Dental Chart ─────────────────────────────────────────────────────────────

CREATE TABLE dental_chart_entries (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id    UUID NOT NULL REFERENCES patients(id),
  tooth_number  INT NOT NULL,
  surface       tooth_surface NOT NULL,
  condition     tooth_condition NOT NULL,
  recorded_by   UUID NOT NULL REFERENCES staff(id),
  recorded_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (patient_id, tooth_number, surface)
);

-- ─── Files ────────────────────────────────────────────────────────────────────

CREATE TABLE files (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id        UUID NOT NULL REFERENCES patients(id),
  appointment_id    UUID REFERENCES appointments(id),
  file_type         file_type NOT NULL,
  original_filename TEXT NOT NULL,
  storage_path      TEXT NOT NULL,  -- Supabase Storage path
  mime_type         TEXT NOT NULL,
  size_bytes        INT NOT NULL,
  uploaded_by       UUID REFERENCES staff(id),
  uploaded_at       TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Invoices ─────────────────────────────────────────────────────────────────

CREATE TABLE invoices (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id     UUID NOT NULL REFERENCES patients(id),
  appointment_id UUID UNIQUE NOT NULL REFERENCES appointments(id),
  line_items     JSONB DEFAULT '[]',
  total_amount   NUMERIC(12,2) NOT NULL,
  currency       TEXT DEFAULT 'PHP',
  status         invoice_status DEFAULT 'DRAFT',
  issued_at      TIMESTAMPTZ,
  paid_at        TIMESTAMPTZ,
  created_by     UUID REFERENCES staff(id),
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

-- ─── Audit Log ────────────────────────────────────────────────────────────────

CREATE TABLE audit_log (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  table_name    TEXT NOT NULL,
  record_id     UUID NOT NULL,
  action        audit_action NOT NULL,
  performed_by  UUID REFERENCES auth.users(id),
  performed_at  TIMESTAMPTZ DEFAULT NOW(),
  before_data   JSONB,
  after_data    JSONB
);

CREATE INDEX idx_audit_table_record ON audit_log(table_name, record_id);
CREATE INDEX idx_audit_performed_at ON audit_log(performed_at);

-- ─── System Settings ─────────────────────────────────────────────────────────

CREATE TABLE system_settings (
  id            TEXT PRIMARY KEY DEFAULT 'global',
  clinic_name   TEXT DEFAULT 'GT Dental Clinic',
  timezone      TEXT DEFAULT 'Asia/Manila',
  slot_duration INT DEFAULT 30,
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO system_settings (id, clinic_name) VALUES ('global', 'GT Dental Clinic')
  ON CONFLICT (id) DO NOTHING;

-- ═══════════════════════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY POLICIES
-- ═══════════════════════════════════════════════════════════════════════════════

-- Helper function to check if the current user is a staff member
CREATE OR REPLACE FUNCTION is_staff()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM staff
    WHERE auth_user_id = auth.uid()
    AND is_active = TRUE
  );
$$ LANGUAGE SQL SECURITY DEFINER;

-- Helper function to check staff role
CREATE OR REPLACE FUNCTION get_staff_role()
RETURNS TEXT AS $$
  SELECT (auth.jwt() -> 'user_metadata' ->> 'role');
$$ LANGUAGE SQL SECURITY DEFINER;

-- Enable RLS on all tables
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE medical_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE treatment_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE dental_chart_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE files ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- ── Staff table policies ──────────────────────────────────────────────────────
CREATE POLICY "Staff can view all staff" ON staff
  FOR SELECT USING (is_staff());

CREATE POLICY "Admin can manage staff" ON staff
  FOR ALL USING (get_staff_role() = 'ADMIN');

-- ── Customer profiles ─────────────────────────────────────────────────────────
CREATE POLICY "Customers view own profile" ON customer_profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "Customers update own profile" ON customer_profiles
  FOR UPDATE USING (id = auth.uid());

CREATE POLICY "Staff view all customer profiles" ON customer_profiles
  FOR SELECT USING (is_staff());

CREATE POLICY "Staff update customer profiles" ON customer_profiles
  FOR UPDATE USING (is_staff());

CREATE POLICY "Customer can insert own profile" ON customer_profiles
  FOR INSERT WITH CHECK (id = auth.uid());

-- ── Patients ─────────────────────────────────────────────────────────────────
CREATE POLICY "Staff can manage patients" ON patients
  FOR ALL USING (is_staff());

CREATE POLICY "Customer can view own patient record" ON patients
  FOR SELECT USING (
    customer_profile_id = auth.uid()
  );

-- ── Appointment requests ───────────────────────────────────────────────────────
CREATE POLICY "Customer views own requests" ON appointment_requests
  FOR SELECT USING (customer_id = auth.uid());

CREATE POLICY "Customer creates own requests" ON appointment_requests
  FOR INSERT WITH CHECK (customer_id = auth.uid());

CREATE POLICY "Staff manages all requests" ON appointment_requests
  FOR ALL USING (is_staff());

-- ── Messages ──────────────────────────────────────────────────────────────────
CREATE POLICY "Customer views own messages" ON messages
  FOR SELECT USING (customer_id = auth.uid());

CREATE POLICY "Customer sends own messages" ON messages
  FOR INSERT WITH CHECK (
    customer_id = auth.uid() AND sender_type = 'customer'
  );

CREATE POLICY "Staff views all messages" ON messages
  FOR SELECT USING (is_staff());

CREATE POLICY "Staff sends messages" ON messages
  FOR INSERT WITH CHECK (is_staff() AND sender_type = 'staff');

-- ── Appointments ──────────────────────────────────────────────────────────────
CREATE POLICY "Staff manages appointments" ON appointments
  FOR ALL USING (is_staff());

CREATE POLICY "Customer views own appointments" ON appointments
  FOR SELECT USING (
    patient_id IN (
      SELECT id FROM patients WHERE customer_profile_id = auth.uid()
    )
  );

-- ── Treatment notes ───────────────────────────────────────────────────────────
CREATE POLICY "Staff manages treatment notes" ON treatment_notes
  FOR ALL USING (is_staff());

CREATE POLICY "Customer views non-internal notes" ON treatment_notes
  FOR SELECT USING (
    is_internal_only = FALSE AND
    patient_id IN (
      SELECT id FROM patients WHERE customer_profile_id = auth.uid()
    )
  );

-- ── Dental chart ──────────────────────────────────────────────────────────────
CREATE POLICY "Staff manages chart" ON dental_chart_entries
  FOR ALL USING (is_staff());

-- ── Files ─────────────────────────────────────────────────────────────────────
CREATE POLICY "Staff manages files" ON files
  FOR ALL USING (is_staff());

-- ── Invoices ──────────────────────────────────────────────────────────────────
CREATE POLICY "Staff manages invoices" ON invoices
  FOR ALL USING (is_staff());

CREATE POLICY "Customer views own invoices" ON invoices
  FOR SELECT USING (
    patient_id IN (
      SELECT id FROM patients WHERE customer_profile_id = auth.uid()
    )
  );

-- ── System settings ───────────────────────────────────────────────────────────
CREATE POLICY "Anyone can view settings" ON system_settings
  FOR SELECT USING (TRUE);

CREATE POLICY "Admin can update settings" ON system_settings
  FOR UPDATE USING (get_staff_role() = 'ADMIN');

-- ── Audit log ─────────────────────────────────────────────────────────────────
CREATE POLICY "Staff views audit log" ON audit_log
  FOR SELECT USING (is_staff());

CREATE POLICY "Authenticated can insert audit" ON audit_log
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- ── Medical history ───────────────────────────────────────────────────────────
CREATE POLICY "Staff manages medical history" ON medical_history
  FOR ALL USING (is_staff());
