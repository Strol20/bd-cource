import { prisma } from "../db.js";
import * as repo from "../repositories/analytics.repository.js";
import {
  escapeLike,
  requireId,
  validateDate,
  validateDateRange,
  validatePagination,
  validatePositiveInt,
  validateSurnamePrefix,
} from "../utils/analytics.validators.js";

const offsetOf = (page, size) => (page - 1) * size;

export function searchPatientsBySurname(prefix, page = 1, size = 10) {
  validateSurnamePrefix(prefix);
  validatePagination(page, size);
  return repo.searchPatientsBySurnamePrefix(prisma, {
    pattern: `${escapeLike(prefix.trim())}%`,
    limit: size,
    offset: offsetOf(page, size),
  });
}

export function getScheduledAppointments(page = 1, size = 10) {
  validatePagination(page, size);
  return repo.listScheduledAppointments(prisma, { limit: size, offset: offsetOf(page, size) });
}

export function getCanceledAppointments(from, to, page = 1, size = 5) {
  validateDateRange(from, to);
  validatePagination(page, size);
  return repo.listCanceledAppointments(prisma, { from, to, limit: size, offset: offsetOf(page, size) });
}

export function getDoctorSchedule(doctorId, from, limit = 5) {
  requireId(doctorId, "doctorId");
  validateDate(from, "from");
  validatePositiveInt(limit, "limit");
  return repo.listDoctorSchedule(prisma, { doctorId, from, limit });
}

export function getPlannedAppointmentsCount(doctorId, from) {
  requireId(doctorId, "doctorId");
  validateDate(from, "from");
  return repo.countPlannedAppointments(prisma, { doctorId, from });
}

export function getDoctorWorkload(from, to, minAppointments = 1) {
  validateDateRange(from, to);
  validatePositiveInt(minAppointments, "minAppointments");
  return repo.getDoctorWorkload(prisma, { from, to, minAppointments });
}

export function getDoctorRating(minReviews = 2, topN = 5) {
  validatePositiveInt(minReviews, "minReviews");
  validatePositiveInt(topN, "topN");
  return repo.getDoctorRatingTop(prisma, { minReviews, topN });
}
