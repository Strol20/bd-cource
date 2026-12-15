export function selectDepartment(db, departmentId) {
  return db.departments.findUnique({ where: { department_id: departmentId } });
}

export function selectDepartments(db) {
  return db.departments.findMany({ orderBy: { name: "asc" } });
}

export function insertDepartment(db, { name, building, floor ={}}) {
  return db.departments.create({ 
    data:{
      name: name,
      building: building,
      floor: floor
    } });
}

export function updateDepartment(db, departmentId, { name, building, floor } = {}) {
  return db.departments.update({ where: { department_id: departmentId }, 
    data: { 
      name, 
      building, 
      floor } });
}

export function deleteDepartment(db, departmentId) {
  return db.departments.delete({ where: { department_id: departmentId } });
}
