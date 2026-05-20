-- Create audit log triggers to automatically log changes
CREATE OR REPLACE FUNCTION audit_trigger_func()
RETURNS TRIGGER AS $$
DECLARE
  v_old_data JSONB := NULL;
  v_new_data JSONB := NULL;
  v_performed_by UUID;
  v_record_id UUID;
BEGIN
  -- Retrieve current authenticated user ID from Supabase context
  v_performed_by := auth.uid();

  IF (TG_OP = 'UPDATE') THEN
    v_old_data := to_jsonb(OLD);
    v_new_data := to_jsonb(NEW);
    v_record_id := OLD.id;
  ELSIF (TG_OP = 'DELETE') THEN
    v_old_data := to_jsonb(OLD);
    v_record_id := OLD.id;
  ELSIF (TG_OP = 'INSERT') THEN
    v_new_data := to_jsonb(NEW);
    v_record_id := NEW.id;
  END IF;

  INSERT INTO audit_log (
    table_name,
    record_id,
    action,
    performed_by,
    before_data,
    after_data
  ) VALUES (
    TG_TABLE_NAME,
    v_record_id,
    TG_OP::audit_action,
    v_performed_by,
    v_old_data,
    v_new_data
  );

  IF (TG_OP = 'DELETE') THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Attach triggers to tables we want to audit

-- Appointments trigger
DROP TRIGGER IF EXISTS audit_appointments_trigger ON appointments;
CREATE TRIGGER audit_appointments_trigger
AFTER INSERT OR UPDATE OR DELETE ON appointments
FOR EACH ROW EXECUTE FUNCTION audit_trigger_func();

-- Appointment Requests trigger
DROP TRIGGER IF EXISTS audit_requests_trigger ON appointment_requests;
CREATE TRIGGER audit_requests_trigger
AFTER INSERT OR UPDATE OR DELETE ON appointment_requests
FOR EACH ROW EXECUTE FUNCTION audit_trigger_func();

-- Patients trigger
DROP TRIGGER IF EXISTS audit_patients_trigger ON patients;
CREATE TRIGGER audit_patients_trigger
AFTER INSERT OR UPDATE OR DELETE ON patients
FOR EACH ROW EXECUTE FUNCTION audit_trigger_func();

-- Staff trigger
DROP TRIGGER IF EXISTS audit_staff_trigger ON staff;
CREATE TRIGGER audit_staff_trigger
AFTER INSERT OR UPDATE OR DELETE ON staff
FOR EACH ROW EXECUTE FUNCTION audit_trigger_func();

-- Medical History trigger
DROP TRIGGER IF EXISTS audit_med_history_trigger ON medical_history;
CREATE TRIGGER audit_med_history_trigger
AFTER INSERT OR UPDATE OR DELETE ON medical_history
FOR EACH ROW EXECUTE FUNCTION audit_trigger_func();

-- Treatment Notes trigger
DROP TRIGGER IF EXISTS audit_treatment_notes_trigger ON treatment_notes;
CREATE TRIGGER audit_treatment_notes_trigger
AFTER INSERT OR UPDATE OR DELETE ON treatment_notes
FOR EACH ROW EXECUTE FUNCTION audit_trigger_func();
