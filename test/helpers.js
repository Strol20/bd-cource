import { prisma } from "../src/db.js";

if (!process.env.DATABASE_URL?.includes("test")) {
  throw new Error("Тести мають запускатися на тестовій БД (в назві має бути 'test')");
}

export async function resetDb() {
  await prisma.$executeRaw`
    TRUNCATE TABLE review, treatments, appointments, doctor_departments,
                   doctors, patients, departments
    RESTART IDENTITY CASCADE`;
}

let counter = 0;

export async function createDoctor(overrides = {}) {
  counter++;
  return prisma.doctors.create({
    data: {
      first_name: "Тест",
      last_name: `Лікар${counter}`,
      specialization: "Терапевт",
      phone: `+38050000${String(counter).padStart(4, "0")}`,
      ...overrides,
    },
  });
}

export async function createPatient(overrides = {}) {
  counter++;
  return prisma.patients.create({
    data: {
      first_name: "Тест",
      last_name: `Пацієнт${counter}`,
      date_of_birth: new Date("1990-01-01"),
      phone: `+38067000${String(counter).padStart(4, "0")}`,
      email: `patient${counter}@test.com`,
      ...overrides,
    },
  });
}

export function slot(hour, durationHours = 1, day = 15) {
  const start = new Date(Date.UTC(2030, 0, day, hour, 0, 0));
  const end = new Date(start.getTime() + durationHours * 3600 * 1000);
  return { start, end };
}