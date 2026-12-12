const db = require('../config/database');

async function listAll({ departmentId } = {}) {
  const params = [];
  let where = '';
  if (departmentId) {
    where = 'WHERE s.department_id = ?';
    params.push(departmentId);
  }

  return db.query(
    `SELECT s.id, s.user_id, s.name, s.email, s.phone, s.department_id,
            s.designation, s.specialization, s.is_available, s.created_at,
            d.name AS department_name
     FROM staff s
     JOIN departments d ON s.department_id = d.id
     ${where}
     ORDER BY s.name ASC`,
    params
  );
}

async function findById(id) {
  const rows = await db.query(
    `SELECT s.id, s.user_id, s.name, s.email, s.phone, s.department_id,
            s.designation, s.specialization, s.is_available,
            d.name AS department_name
     FROM staff s
     JOIN departments d ON s.department_id = d.id
     WHERE s.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function createStaff({ name, email, phone = null, departmentId, designation, specialization = null }) {
  const result = await db.query(
    `INSERT INTO staff (name, email, phone, department_id, designation, specialization)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [name, email, phone, departmentId, designation, specialization]
  );
  return findById(result.insertId);
}

module.exports = {
  listAll,
  findById,
  createStaff
};
