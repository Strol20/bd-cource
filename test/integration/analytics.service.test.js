import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { prisma } from "../../src/db.js";
import {
  searchPatientsBySurname,
  getScheduledAppointments,
  getCanceledAppointments,
  getDoctorSchedule,
  getPlannedAppointmentsCount,
  getDoctorWorkload,
  getDoctorRating,
} from "../../src/service/analytics.service.js";
import { ValidationError } from "../../src/errors/index.js";
import { resetDb, createDoctor, createPatient } from "../helpers.js";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const at = (day, hour = 10, minute = 0, month = 1, year = 2030) =>
  new Date(Date.UTC(year, month - 1, day, hour, minute));

async function addAppointment({ doctor, patient, start, hours = 1, status = "Заплановано" }) {
  const p = patient ?? (await createPatient());
  return prisma.appointments.create({
    data: {
      doctor_id: doctor.doctor_id,
      patient_id: p.patient_id,
      appointment_date: start,
      appointment_end: new Date(start.getTime() + hours * 3600_000),
      status,
    },
  });
}

const addReview = (appointment, rating) =>
  prisma.review.create({ data: { appointment_id: appointment.appointment_id, rating } });

describe("searchPatientsBySurname", () => {
  it("знаходить за початком прізвища без урахування регістру й сортує за алфавітом", async () => {
    await createPatient({ first_name: "Анна", last_name: "Шевчук" });
    await createPatient({ first_name: "Петро", last_name: "ШЕВЧЕНКО" });
    await createPatient({ first_name: "Ігор", last_name: "Іванов" });
    await createPatient({ first_name: "Олег", last_name: "Грушевський" }); 

    const rows = await searchPatientsBySurname("шев");

    expect(rows.map((r) => r.last_name)).toEqual(["ШЕВЧЕНКО", "Шевчук"]);
    expect(Object.keys(rows[0]).sort()).toEqual(["first_name", "last_name", "patient_id"]);
  });

  it("не повертає м'яко видалених пацієнтів", async () => {
    await createPatient({ last_name: "Шевчук" });
    await createPatient({ last_name: "Шевченко", deleted_at: new Date() });

    const rows = await searchPatientsBySurname("Шев");

    expect(rows.map((r) => r.last_name)).toEqual(["Шевчук"]);
  });

  it("символи % та _ у пошуку трактуються буквально, а не як шаблон", async () => {
    await createPatient({ last_name: "Шевчук" });

    expect(await searchPatientsBySurname("%")).toEqual([]);
    expect(await searchPatientsBySurname("Ш_в")).toEqual([]);
  });

  it("пагінація: друга сторінка містить решту записів", async () => {
    for (const last_name of ["Шева", "Шевб", "Шевв"]) await createPatient({ last_name });

    const page1 = await searchPatientsBySurname("Шев", 1, 2);
    const page2 = await searchPatientsBySurname("Шев", 2, 2);

    expect(page1.map((r) => r.last_name)).toEqual(["Шева", "Шевб"]);
    expect(page2.map((r) => r.last_name)).toEqual(["Шевв"]);
  });

  it("повертає порожній масив, якщо збігів немає", async () => {
    await createPatient({ last_name: "Шевчук" });
    expect(await searchPatientsBySurname("Яковенко")).toEqual([]);
  });

  it("ValidationError для порожнього префікса та некоректної пагінації", async () => {
    expect(() => searchPatientsBySurname("  ")).toThrow(ValidationError);
    expect(() => searchPatientsBySurname("Шев", 0, 10)).toThrow(ValidationError);
    expect(() => searchPatientsBySurname("Шев", 1, 1000)).toThrow(ValidationError);
  });
});

describe("getScheduledAppointments", () => {
  async function seed() {
    const doctor = await createDoctor();
    const late = await createPatient({ last_name: "Пізній" });
    const early = await createPatient({ last_name: "Ранній" });
    const canceled = await createPatient({ last_name: "Скасований" });
    await addAppointment({ doctor, patient: late, start: at(10, 12) });
    await addAppointment({ doctor, patient: early, start: at(10, 9) });
    await addAppointment({ doctor, patient: canceled, start: at(10, 10), status: "Скасовано" });
    return { doctor };
  }

  it("повертає лише заплановані прийоми з прізвищем пацієнта, від найближчого", async () => {
    await seed();

    const rows = await getScheduledAppointments();

    expect(rows.map((r) => r.last_name)).toEqual(["Ранній", "Пізній"]);
    expect(rows.every((r) => r.status === "Заплановано")).toBe(true);
    expect(rows[0].appointment_date).toEqual(at(10, 9));
  });

  it("пагінація LIMIT/OFFSET: найближчий прийом на першій сторінці розміру 1", async () => {
    await seed();

    const first = await getScheduledAppointments(1, 1);
    const second = await getScheduledAppointments(2, 1);
    const third = await getScheduledAppointments(3, 1);

    expect(first.map((r) => r.last_name)).toEqual(["Ранній"]);
    expect(second.map((r) => r.last_name)).toEqual(["Пізній"]);
    expect(third).toEqual([]);
  });
});
describe("getCanceledAppointments", () => {
  async function seed() {
    const doctor = await createDoctor();
    const mk = (start, status = "Скасовано") => addAppointment({ doctor, start, status });
    return {
      doctor,
      before: await mk(at(31, 23, 59, 12, 2029)), 
      onFrom: await mk(at(1, 0, 0)), 
      mid1: await mk(at(10, 9)),
      mid2: await mk(at(20, 9)),
      planned: await mk(at(12, 9), "Заплановано"),
      onTo: await mk(at(1, 0, 0, 2)), 
    };
  }

  it("повертає лише скасовані прийоми в періоді [from, to) у хронологічному порядку", async () => {
    const d = await seed();

    const rows = await getCanceledAppointments(at(1, 0), at(1, 0, 0, 2));

    expect(rows.map((r) => r.appointment_id)).toEqual([
      d.onFrom.appointment_id,
      d.mid1.appointment_id,
      d.mid2.appointment_id,
    ]);
    expect(Object.keys(rows[0]).sort()).toEqual(
      ["appointment_date", "appointment_id", "doctor_id", "patient_id"],
    );
  });

  it("пагінація розбиває результат без пропусків і дублікатів", async () => {
    const d = await seed();
    const from = at(1, 0);
    const to = at(1, 0, 0, 2);

    const p1 = await getCanceledAppointments(from, to, 1, 2);
    const p2 = await getCanceledAppointments(from, to, 2, 2);

    expect(p1.map((r) => r.appointment_id)).toEqual([d.onFrom.appointment_id, d.mid1.appointment_id]);
    expect(p2.map((r) => r.appointment_id)).toEqual([d.mid2.appointment_id]);
  });

  it("ValidationError, якщо кінець періоду не пізніше за початок", async () => {
    expect(() => getCanceledAppointments(at(5), at(5))).toThrow(ValidationError);
    expect(() => getCanceledAppointments(at(6), at(5))).toThrow(ValidationError);
    expect(() => getCanceledAppointments("2030-01-01", at(5))).toThrow(ValidationError);
  });
});
describe("getDoctorSchedule / getPlannedAppointmentsCount", () => {
  async function seed() {
    const doctor = await createDoctor();
    const other = await createDoctor();
    const bohdan = await createPatient({ first_name: "Богдан", last_name: "Шевчук" });
    await addAppointment({ doctor, patient: bohdan, start: at(10, 14), hours: 0.5 });
    await addAppointment({ doctor, start: at(12, 12) });
    await addAppointment({ doctor, start: at(20, 10) });
    await addAppointment({ doctor, start: at(11, 10), status: "Скасовано" });
    await addAppointment({ doctor, start: at(5, 10), status: "Завершено" });
    await addAppointment({ doctor: other, start: at(13, 10) });
    return { doctor, other };
  }

  it("розклад: лише заплановані прийоми цього лікаря від дати, ім'я пацієнта «Прізвище Ім'я»", async () => {
    const { doctor } = await seed();

    const rows = await getDoctorSchedule(doctor.doctor_id, at(9, 0), 2);

    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      appointment_date: at(10, 14),
      appointment_end: at(10, 14, 30),
      patient: "Шевчук Богдан",
    });
    expect(rows[1].appointment_date).toEqual(at(12, 12));
  });

  it("розклад без ліміту повертає не більше 5 найближчих", async () => {
    const doctor = await createDoctor();
    for (let day = 1; day <= 7; day++) await addAppointment({ doctor, start: at(day, 10) });

    const rows = await getDoctorSchedule(doctor.doctor_id, at(1, 0));

    expect(rows).toHaveLength(5);
    expect(rows[4].appointment_date).toEqual(at(5, 10));
  });

  it("кількість запланованих прийомів рахує лише потрібні рядки й повертає number", async () => {
    const { doctor, other } = await seed();

    const count = await getPlannedAppointmentsCount(doctor.doctor_id, at(9, 0));

    expect(count).toBe(3);
    expect(typeof count).toBe("number");
    expect(await getPlannedAppointmentsCount(other.doctor_id, at(9, 0))).toBe(1);
  });

  it("для лікаря без прийомів кількість дорівнює 0, а розклад порожній", async () => {
    const doctor = await createDoctor();

    expect(await getPlannedAppointmentsCount(doctor.doctor_id, at(1, 0))).toBe(0);
    expect(await getDoctorSchedule(doctor.doctor_id, at(1, 0))).toEqual([]);
  });

  it("ValidationError для некоректного doctorId", async () => {
    expect(() => getDoctorSchedule(0, at(1))).toThrow(ValidationError);
    expect(() => getPlannedAppointmentsCount("1", at(1))).toThrow(ValidationError);
  });
});

describe("getDoctorWorkload (аналітика: GROUP BY, FILTER, HAVING)", () => {
  const from = at(1, 0);
  const to = at(1, 0, 0, 2);

  async function seed() {
    const kovalenko = await createDoctor({ last_name: "Коваленко" });
    const melnyk = await createDoctor({ last_name: "Мельник" });
    const removed = await createDoctor({ last_name: "Видалений", deleted_at: new Date() });

    await addAppointment({ doctor: kovalenko, start: at(5, 8), hours: 1, status: "Завершено" });
    await addAppointment({ doctor: kovalenko, start: at(5, 10), hours: 1.5, status: "Завершено" });
    await addAppointment({ doctor: kovalenko, start: at(5, 13), status: "Скасовано" });
    await addAppointment({ doctor: kovalenko, start: at(5, 15), status: "Заплановано" });
    await addAppointment({ doctor: kovalenko, start: at(3, 9, 0, 2) });

    await addAppointment({ doctor: melnyk, start: at(6, 8), status: "Скасовано" });
    await addAppointment({ doctor: melnyk, start: at(6, 10) });
    await addAppointment({ doctor: melnyk, start: at(6, 12) });

    await addAppointment({ doctor: removed, start: at(7, 8), status: "Завершено" });
    return { kovalenko, melnyk, removed };
  }

  it("рахує total / completed / cancelled / cancel_pct / hours для кожного активного лікаря", async () => {
    await seed();

    const rows = await getDoctorWorkload(from, to);

    expect(rows).toEqual([
      { doctor: "Коваленко", total: 4, completed: 2, cancelled: 1, cancel_pct: 25, hours: 2.5 },
      { doctor: "Мельник", total: 3, completed: 0, cancelled: 1, cancel_pct: 33.3, hours: 0 },
    ]);
  });

  it("HAVING: відсікає лікарів із кількістю прийомів менше мінімуму", async () => {
    await seed();

    const rows = await getDoctorWorkload(from, to, 4);

    expect(rows.map((r) => r.doctor)).toEqual(["Коваленко"]);
  });

  it("враховує лише прийоми з вказаного періоду", async () => {
    await seed();

    const february = await getDoctorWorkload(at(1, 0, 0, 2), at(1, 0, 0, 3));

    expect(february).toEqual([
      { doctor: "Коваленко", total: 1, completed: 0, cancelled: 0, cancel_pct: 0, hours: 0 },
    ]);
  });

  it("при однаковій кількості прийомів сортує за прізвищем", async () => {
    const b = await createDoctor({ last_name: "Бондаренко" });
    const a = await createDoctor({ last_name: "Авраменко" });
    await addAppointment({ doctor: b, start: at(5, 8) });
    await addAppointment({ doctor: a, start: at(5, 8) });

    const rows = await getDoctorWorkload(from, to);

    expect(rows.map((r) => r.doctor)).toEqual(["Авраменко", "Бондаренко"]);
  });

  it("порожній результат, якщо прийомів у періоді немає", async () => {
    expect(await getDoctorWorkload(from, to)).toEqual([]);
  });

  it("ValidationError для некоректного періоду та minAppointments", async () => {
    expect(() => getDoctorWorkload(to, from)).toThrow(ValidationError);
    expect(() => getDoctorWorkload(from, to, 0)).toThrow(ValidationError);
  });
});

describe("getDoctorRating (аналітика: CTE + RANK() OVER)", () => {
  async function doctorWithReviews(overrides, ratings) {
    const doctor = await createDoctor(overrides);
    for (let i = 0; i < ratings.length; i++) {
      const appt = await addAppointment({ doctor, start: at(5 + i, 9), status: "Завершено" });
      await addReview(appt, ratings[i]);
    }
    return doctor;
  }

  it("рахує кількість відгуків і середню оцінку та впорядковує за місцем", async () => {
    const top = await doctorWithReviews(
      { first_name: "Іван", last_name: "Кравчук", specialization: "Кардіолог" }, [5, 4]);
    await doctorWithReviews({ first_name: "Олександр", last_name: "Мельник" }, [3, 3, 2]);

    const rows = await getDoctorRating();

    expect(rows).toEqual([
      { doctor_id: top.doctor_id, doctor: "Іван Кравчук", specialization: "Кардіолог",
        reviews: 2, avg_rating: 4.5, place: 1 },
      expect.objectContaining({ doctor: "Олександр Мельник", reviews: 3, avg_rating: 2.67, place: 2 }),
    ]);
  });

  it("HAVING: лікар лише з одним відгуком не потрапляє в рейтинг", async () => {
    await doctorWithReviews({ last_name: "Одинак" }, [5]);
    await doctorWithReviews({ last_name: "Надійний" }, [4, 4]);

    const rows = await getDoctorRating();

    expect(rows.map((r) => r.doctor.split(" ")[1])).toEqual(["Надійний"]);

    const withSingle = await getDoctorRating(1);
    expect(withSingle.map((r) => r.doctor.split(" ")[1])).toEqual(["Одинак", "Надійний"]);
  });

  it("RANK: однакові середні оцінки ділять місце, наступне місце пропускається", async () => {
    await doctorWithReviews({ last_name: "Перший" }, [5, 4]);
    await doctorWithReviews({ last_name: "Другий" }, [4, 5]);
    await doctorWithReviews({ last_name: "Третій" }, [3, 3]);

    const rows = await getDoctorRating();

    expect(rows.map((r) => [r.doctor.split(" ")[1], r.place])).toEqual([
      ["Перший", 1],
      ["Другий", 1],
      ["Третій", 3],
    ]);
  });

  it("WHERE place <= N обмежує топ", async () => {
    await doctorWithReviews({ last_name: "А" }, [5, 5]);
    await doctorWithReviews({ last_name: "Б" }, [4, 4]);
    await doctorWithReviews({ last_name: "В" }, [3, 3]);

    const rows = await getDoctorRating(2, 2);

    expect(rows.map((r) => r.place)).toEqual([1, 2]);
  });

  it("не враховує м'яко видалених лікарів", async () => {
    await doctorWithReviews({ last_name: "Звільнений", deleted_at: new Date() }, [5, 5]);
    await doctorWithReviews({ last_name: "Працює" }, [3, 3]);

    const rows = await getDoctorRating();

    expect(rows).toHaveLength(1);
    expect(rows[0].doctor).toMatch(/Працює$/);
    expect(rows[0].place).toBe(1);
  });

  it("порожній результат, якщо відгуків немає", async () => {
    await createDoctor();
    expect(await getDoctorRating()).toEqual([]);
  });

  it("ValidationError для некоректних параметрів", async () => {
    expect(() => getDoctorRating(0)).toThrow(ValidationError);
    expect(() => getDoctorRating(2, -1)).toThrow(ValidationError);
  });
});
