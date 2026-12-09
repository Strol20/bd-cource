-- Prevent overlapping appointments for doctor and patient
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "appointments"
  ADD CONSTRAINT excl_doctor_no_overlap
  EXCLUDE USING gist (
    doctor_id WITH =,
    tsrange(appointment_date, appointment_end) WITH &&
  ) WHERE (status <> 'Скасовано');

ALTER TABLE "appointments"
  ADD CONSTRAINT excl_patient_no_overlap
  EXCLUDE USING gist (
    patient_id WITH =,
    tsrange(appointment_date, appointment_end) WITH &&
  ) WHERE (status <> 'Скасовано');