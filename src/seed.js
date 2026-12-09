import { prisma } from "./db.js";

// ---------- Дані (ті самі, що у вашому SQL) ----------

const departments = [
  { name: "Психотерапія", building: "Корпус А", floor: 2 },
  { name: "Кардіологія", building: "Корпус Б", floor: 3 },
  { name: "Паталогоанатомічне відділення", building: "Окремий корпус В", floor: 1 },
];

// depts: назви відділень, у яких працює лікар (таблиця doctor_departments)
const doctors = [
  { first_name: "Олександр", last_name: "Мельник", specialization: "Психотерапевт", phone: "+380971112233", depts: ["Психотерапія"] },
  { first_name: "Іван", last_name: "Кравчук", specialization: "Кардіолог", phone: "+380972223344", depts: ["Кардіологія"] },
  { first_name: "Андрій", last_name: "Шевченко", specialization: "Патологоанатом", phone: "+380973334455", depts: ["Паталогоанатомічне відділення"] },
];

const patients = [
  { first_name: "Анна", last_name: "Шевчук", date_of_birth: "2001-05-23", phone: "+380976542233", email: "anna.shevchyk@gmail.com" },
  { first_name: "Ігор", last_name: "Олійник", date_of_birth: "2004-03-14", phone: "+380971112435", email: "igor.oliynyk@gmail.com" },
  { first_name: "Марія", last_name: "Ткачук", date_of_birth: "2005-11-04", phone: "+380973334345", email: "maria.tkachyk@gmail.com" },
];

// Пацієнт шукається за email, лікар за phone — id вручну не потрібні
const appointments = [
  { patient: "anna.shevchyk@gmail.com", doctor: "+380972223344", start: "2026-10-27T10:00:00Z", end: "2026-10-27T11:00:00Z", diagnosis: null, status: "Заплановано" },
  { patient: "igor.oliynyk@gmail.com", doctor: "+380971112233", start: "2026-11-07T12:00:00Z", end: "2026-11-07T13:00:00Z", diagnosis: "Посттравматичний стресовий розлад", status: "Заплановано" },
  { patient: "maria.tkachyk@gmail.com", doctor: "+380973334455", start: "2026-10-21T11:00:00Z", end: "2026-10-21T12:00:00Z", diagnosis: "Посмертна експертиза", status: "Завершено" },
];

// appt — номер прийому з масиву вище (з 1)
const treatments = [
  { appt: 1, type: "Консультація, Первинний огляд кардіолога та вимірювання тиску", status: "Заплановано" },
  { appt: 2, type: "Психотерапія, Когнітивно-поведінкова сесія", status: "Заплановано" },
  { appt: 3, type: "Розтин/Експертиза, Гістологічне дослідження тканин та складання висновку", status: "Завершено" },
];

const reviews = [
  { appt: 1, rating: 5, comment: "Лікар уважний, все пояснив" },
  { appt: 2, rating: 4, comment: "Добре, але довго чекала" },
  { appt: 3, rating: 3, comment: null },
  { appt: 1, rating: 4, comment: "Консультація корисна, але мало часу" },
  { appt: 2, rating: 2, comment: "Сесія не допомогла" },
];

async function main() {
  await prisma.$transaction(
    async (tx) => {
      // 0. Очищення з обнуленням лічильників id
      await tx.$executeRaw`
        TRUNCATE TABLE review, treatments, appointments, doctor_departments,
                       doctors, patients, departments
        RESTART IDENTITY CASCADE`;

      // 1. Відділення
      const deptIdByName = new Map();
      for (const d of departments) {
        const row = await tx.departments.create({ data: d });
        deptIdByName.set(d.name, row.department_id);
      }

      // 2. Лікарі та їхні відділення
      const doctorIdByPhone = new Map();
      for (const { depts, ...doc } of doctors) {
        const row = await tx.doctors.create({ data: doc });
        doctorIdByPhone.set(doc.phone, row.doctor_id);
        for (const name of depts) {
          await tx.doctor_departments.create({
            data: { doctor_id: row.doctor_id, department_id: deptIdByName.get(name) },
          });
        }
      }

      // 3. Пацієнти
      const patientIdByEmail = new Map();
      for (const p of patients) {
        const row = await tx.patients.create({
          data: { ...p, date_of_birth: new Date(p.date_of_birth) },
        });
        patientIdByEmail.set(p.email, row.patient_id);
      }

      // 4. Прийоми (зберігаємо id за порядком)
      const appointmentIds = [];
      for (const a of appointments) {
        const row = await tx.appointments.create({
          data: {
            patient_id: patientIdByEmail.get(a.patient),
            doctor_id: doctorIdByPhone.get(a.doctor),
            appointment_date: new Date(a.start),
            appointment_end: new Date(a.end),
            diagnosis: a.diagnosis,
            status: a.status,
          },
        });
        appointmentIds.push(row.appointment_id);
      }

      // 5. Призначення
      for (const t of treatments) {
        await tx.treatments.create({
          data: { appointment_id: appointmentIds[t.appt - 1], type: t.type, status: t.status },
        });
      }

      // 6. Відгуки
      for (const r of reviews) {
        await tx.review.create({
          data: { appointment_id: appointmentIds[r.appt - 1], rating: r.rating, comment: r.comment },
        });
      }

      console.log(
        `Створено: ${departments.length} відділень, ${doctors.length} лікарів, ` +
          `${patients.length} пацієнтів, ${appointments.length} прийомів, ` +
          `${treatments.length} призначень, ${reviews.length} відгуків`,
      );
    },
    { timeout: 60_000 },
  );
}

main()
  .catch((e) => {
    console.error("Seed не вдався, транзакцію відкочено:", e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());