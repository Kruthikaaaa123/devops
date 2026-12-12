const db = require('../config/database');

async function findByEmail(email) {
  const rows = await db.query(
    `SELECT u.id, u.name, u.email, u.password_hash, u.role, u.department_id,
            u.phone, u.campus_id_number, u.is_active, u.created_at,
            d.name AS department_name
     FROM users u
     LEFT JOIN departments d ON u.department_id = d.id
     WHERE u.email = ?
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

async function findById(id) {
  const rows = await db.query(
    `SELECT u.id, u.name, u.email, u.role, u.department_id,
            u.phone, u.campus_id_number, u.is_active, u.created_at,
            d.name AS department_name
     FROM users u
     LEFT JOIN departments d ON u.department_id = d.id
     WHERE u.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function createUser({ name, email, passwordHash, role = 'student', departmentId = null, phone = null, campusIdNumber = null }) {
  const result = await db.query(
    `INSERT INTO users (name, email, password_hash, role, department_id, phone, campus_id_number)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [name, email, passwordHash, role, departmentId, phone, campusIdNumber]
  );
  return findById(result.insertId);
}

async function listUsers({ role, search } = {}) {
  const conditions = [];
  const params = [];

  if (role) {
    conditions.push('u.role = ?');
    params.push(role);
  }
  if (search) {
    conditions.push('(u.name LIKE ? OR u.email LIKE ? OR u.campus_id_number LIKE ?)');
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db.query(
    `SELECT u.id, u.name, u.email, u.role, u.department_id, u.phone,
            u.campus_id_number, u.is_active, u.created_at,
            d.name AS department_name
     FROM users u
     LEFT JOIN departments d ON u.department_id = d.id
     ${whereClause}
     ORDER BY u.created_at DESC`,
    params
  );
}

async function updateUserRoleAndStatus(id, { role, departmentId, isActive }) {
  await db.query(
    `UPDATE users
     SET role = COALESCE(?, role),
         department_id = ?,
         is_active = COALESCE(?, is_active)
     WHERE id = ?`,
    [role || null, departmentId !== undefined ? departmentId : null, isActive !== undefined ? isActive : null, id]
  );
  return findById(id);
}

module.exports = {
  findByEmail,
  findById,
  createUser,
  listUsers,
  updateUserRoleAndStatus
};
