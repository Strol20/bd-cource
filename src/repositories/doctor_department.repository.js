export async function selectDoctorDepartments(db, doctorId) {
  const links = await db.doctor_departments.findMany({ where: { doctor_id: doctorId } });
  return db.departments.findMany({
    where: { department_id: { in: links.map((l) => l.department_id) } },
    orderBy: { department_id: "asc" },
  });
}

export async function selectDepartmentDoctors(db, departmentId) {
  const links = await db.doctor_departments.findMany({ where: { department_id: departmentId } });
  return db.doctors.findMany({
    where: { doctor_id: { in: links.map((l) => l.doctor_id) }, deleted_at: null },
    orderBy: [{ last_name: "asc" }, { first_name: "asc" }],
  });
}

export function insertDoctorDepartment(db, doctorId, departmentId) {
  return db.doctor_departments.create({
    data: { 
      doctor_id: doctorId, 
      department_id: departmentId 
    },
  });
}

export function insertDoctorDepartments(db, doctorId, departmentIds) {
  return db.doctor_departments.createMany({
      data: departmentIds.map((id) => ({ 
      doctor_id: doctorId, 
      department_id: id })),
  });
}

export function deleteDoctorDepartment(db, doctorId, departmentId) {
  return db.doctor_departments.deleteMany({
    where: { doctor_id: doctorId, department_id: departmentId },
  });
}

export function deleteDoctorDepartments(db, doctorId) {
  return db.doctor_departments.deleteMany({ where: { doctor_id: doctorId } });
}

export function countDoctorDepartments(db, doctorId) {
  return db.doctor_departments.count({ where: { doctor_id: doctorId } });
}
