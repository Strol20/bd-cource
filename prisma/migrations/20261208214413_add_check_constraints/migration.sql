-- This is an empty migration.
ALTER TABLE appointments ADD CONSTRAINT appointments_status_check
    CHECK (status IN ('Заплановано', 'Завершено', 'Скасовано'));
ALTER TABLE appointments ADD CONSTRAINT chk_appointment_time
    CHECK (appointment_end > appointment_date);
ALTER TABLE treatments ADD CONSTRAINT treatments_status_check
    CHECK (status IN ('Заплановано', 'В процесі', 'Завершено', 'Скасовано'));