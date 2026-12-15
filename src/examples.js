import { prisma } from "./db.js";
import * as departments from "./service/department.service.js";
import * as doctors from "./service/doctor.service.js";
import * as links from "./service/doctor_department.service.js";
import * as patients from "./service/patient.service.js";
import * as appointments from "./service/appointment.service.js";
import * as treatments from "./service/treatment.service.js";

async function expectError(promise) {
  let failed = false;
  try {
    await promise;
  } catch (e) {
    failed = true;
    console.log(`${e.name}: ${e.message}`);
  }
  if (!failed) throw new Error("Очікувалась помилка, але її не було");
}

async function main() {
  console.log(await departments.listDepartments());

  const neuro = await departments.createDepartment({
    name: "Неврологія",
    building: "Корпус А",
    floor: 3,
  });
  await departments.updateDepartment(neuro.department_id, { floor: 4 });
  await departments.deleteDepartment(neuro.department_id);
  await expectError(departments.deleteDepartment(1));

  console.log(await doctors.searchDoctorsBySpecialization("кардіо", 1, 10));

  await links.assignDoctor(2, 1);
  console.log(await links.listDepartmentDoctors(1));
  await expectError(links.assignDoctor(2, 1));

  await links.unassignDoctor(2, 1);
  await expectError(links.unassignDoctor(2, 2));

  console.log(await patients.searchPatientsByLastName("тка"));

  const appointment = await appointments.createAppointment({
    patientId: 1,
    doctorId: 2,
    start: new Date("2027-02-10T10:00:00Z"),
    end: new Date("2027-02-10T11:00:00Z"),
    treatments: [{ type: "Вимірювання тиску" }, { type: "ЕхоКГ" }],
  });
  console.log(appointment);

  await expectError(
    appointments.createAppointment({
      patientId: 2,
      doctorId: 2,
      start: new Date("2027-02-10T10:30:00Z"),
      end: new Date("2027-02-10T11:30:00Z"),
    }),
  );

  const ecg = await treatments.createTreatment(appointment.appointment_id, { type: "ЕКГ" });
  await treatments.updateTreatment(ecg.treatment_id, { status: "В процесі" });
  await treatments.updateTreatment(ecg.treatment_id, { status: "Завершено" });
  await expectError(treatments.updateTreatment(ecg.treatment_id, { type: "Інше" }));
  console.log(await treatments.listTreatments(appointment.appointment_id));

  await expectError(doctors.softDeleteDoctor(2));

  await patients.softDeletePatient(3);
  console.log(await patients.searchPatientsByLastName("тка"));
}

main().finally(() => prisma.$disconnect());