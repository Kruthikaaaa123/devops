const db = require('../config/database');

async function listAll() {
  return db.query(
    `SELECT id, name, code, building, floor, qr_slug, description, created_at
     FROM campus_locations
     ORDER BY name ASC`
  );
}

async function findById(id) {
  const rows = await db.query(
    `SELECT id, name, code, building, floor, qr_slug, description, created_at
     FROM campus_locations WHERE id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findBySlugOrCode(identifier) {
  const rows = await db.query(
    `SELECT id, name, code, building, floor, qr_slug, description, created_at
     FROM campus_locations
     WHERE qr_slug = ? OR code = ?
     LIMIT 1`,
    [identifier, identifier]
  );
  return rows[0] || null;
}

module.exports = {
  listAll,
  findById,
  findBySlugOrCode
};
