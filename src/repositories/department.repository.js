export function findDepartment(db, departmentId) {
  return db.departments.findUnique({ where: { department_id: departmentId } });
}

export function listDepartments(db) {
  return db.departments.findMany({ orderBy: { name: "asc" } });
}

export function insertDepartment(db, data) {
  return db.departments.create({ data });
}

export function updateDepartment(db, departmentId, data) {
  return db.departments.update({ where: { department_id: departmentId }, data });
}

export function deleteDepartment(db, departmentId) {
  return db.departments.delete({ where: { department_id: departmentId } });
}
