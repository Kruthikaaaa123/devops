const db = require('../config/database');

async function listAll() {
  return db.query(
    `SELECT d.id, d.name, d.code, d.description, d.contact_email, d.head_name, d.created_at,
            (SELECT COUNT(*) FROM incidents i WHERE i.department_id = d.id) AS total_incidents,
            (SELECT COUNT(*) FROM staff s WHERE s.department_id = d.id) AS staff_count
     FROM departments d
     ORDER BY d.name ASC`
  );
}

async function findById(id) {
  const rows = await db.query(
    `SELECT id, name, code, description, contact_email, head_name, created_at
     FROM departments WHERE id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function createDepartment({ name, code, description = null, contactEmail = null, headName = null }) {
  const result = await db.query(
    `INSERT INTO departments (name, code, description, contact_email, head_name)
     VALUES (?, ?, ?, ?, ?)`,
    [name, code, description, contactEmail, headName]
  );
  return findById(result.insertId);
}

module.exports = {
  listAll,
  findById,
  createDepartment
};
