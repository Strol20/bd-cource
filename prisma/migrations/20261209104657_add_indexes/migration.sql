-- CreateIndex
CREATE INDEX "appointments_appointment_date_idx" ON "appointments"("appointment_date");

-- CreateIndex
CREATE INDEX "appointments_status_appointment_date_idx" ON "appointments"("status", "appointment_date");

-- CreateIndex
CREATE INDEX "doctor_departments_department_id_idx" ON "doctor_departments"("department_id");

-- CreateIndex
CREATE INDEX "doctors_specialization_idx" ON "doctors"("specialization");

-- CreateIndex
CREATE INDEX "patients_last_name_first_name_idx" ON "patients"("last_name", "first_name");

-- CreateIndex
CREATE INDEX "review_appointment_id_idx" ON "review"("appointment_id");

-- CreateIndex
CREATE INDEX "treatments_appointment_id_idx" ON "treatments"("appointment_id");
