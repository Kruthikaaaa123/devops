const db = require('../config/database');

const INCIDENT_SELECT = `
  SELECT i.id, i.complaint_code, i.title, i.description, i.category, i.priority, i.status,
         i.location_id, i.location_text, i.reporter_id, i.department_id, i.assigned_staff_id,
         i.image_path, i.resolution_notes, i.created_at, i.updated_at, i.resolved_at,
         u.name AS reporter_name, u.email AS reporter_email, u.campus_id_number AS reporter_campus_id,
         cl.name AS location_name, cl.code AS location_code, cl.building AS location_building, cl.floor AS location_floor,
         d.name AS department_name, d.code AS department_code,
         s.name AS staff_name, s.designation AS staff_designation, s.email AS staff_email
  FROM incidents i
  JOIN users u ON i.reporter_id = u.id
  LEFT JOIN campus_locations cl ON i.location_id = cl.id
  LEFT JOIN departments d ON i.department_id = d.id
  LEFT JOIN staff s ON i.assigned_staff_id = s.id
`;

async function createIncident({
  complaintCode,
  title,
  description,
  category,
  priority,
  locationId,
  locationText,
  reporterId,
  imagePath
}) {
  const result = await db.query(
    `INSERT INTO incidents (
       complaint_code, title, description, category, priority, status,
       location_id, location_text, reporter_id, image_path
     ) VALUES (?, ?, ?, ?, ?, 'Pending', ?, ?, ?, ?)`,
    [complaintCode, title, description, category, priority, locationId || null, locationText || null, reporterId, imagePath || null]
  );

  await addIncidentUpdate({
    incidentId: result.insertId,
    updatedBy: reporterId,
    oldStatus: null,
    newStatus: 'Pending',
    comment: 'Incident reported and registered in CampusGuard.'
  });

  return findById(result.insertId);
}

async function addIncidentUpdate({ incidentId, updatedBy, oldStatus, newStatus, comment }) {
  await db.query(
    `INSERT INTO incident_updates (incident_id, updated_by, old_status, new_status, comment)
     VALUES (?, ?, ?, ?, ?)`,
    [incidentId, updatedBy, oldStatus, newStatus, comment]
  );
}

async function getIncidentUpdates(incidentId) {
  return db.query(
    `SELECT iu.id, iu.incident_id, iu.updated_by, iu.old_status, iu.new_status, iu.comment, iu.created_at,
            u.name AS updated_by_name, u.role AS updated_by_role
     FROM incident_updates iu
     JOIN users u ON iu.updated_by = u.id
     WHERE iu.incident_id = ?
     ORDER BY iu.created_at ASC, iu.id ASC`,
    [incidentId]
  );
}

async function findById(id) {
  const rows = await db.query(`${INCIDENT_SELECT} WHERE i.id = ? LIMIT 1`, [id]);
  if (!rows[0]) {
    return null;
  }
  const updates = await getIncidentUpdates(rows[0].id);
  return { ...rows[0], updates };
}

async function findByComplaintCode(code) {
  const rows = await db.query(`${INCIDENT_SELECT} WHERE i.complaint_code = ? LIMIT 1`, [code]);
  if (!rows[0]) {
    return null;
  }
  const updates = await getIncidentUpdates(rows[0].id);
  return { ...rows[0], updates };
}

async function listIncidents(filters = {}) {
  const conditions = [];
  const params = [];

  if (filters.reporterId) {
    conditions.push('i.reporter_id = ?');
    params.push(filters.reporterId);
  }
  if (filters.departmentId) {
    conditions.push('i.department_id = ?');
    params.push(filters.departmentId);
  }
  if (filters.facultyScopeDepartmentId) {
    conditions.push('(i.department_id = ? OR i.reporter_id = ?)');
    params.push(filters.facultyScopeDepartmentId, filters.userId);
  }
  if (filters.status) {
    conditions.push('i.status = ?');
    params.push(filters.status);
  }
  if (filters.category) {
    conditions.push('i.category = ?');
    params.push(filters.category);
  }
  if (filters.priority) {
    conditions.push('i.priority = ?');
    params.push(filters.priority);
  }
  if (filters.locationId) {
    conditions.push('i.location_id = ?');
    params.push(filters.locationId);
  }
  if (filters.search) {
    conditions.push('(i.complaint_code LIKE ? OR i.title LIKE ? OR i.description LIKE ? OR cl.name LIKE ?)');
    const pattern = `%${filters.search}%`;
    params.push(pattern, pattern, pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db.query(
    `${INCIDENT_SELECT} ${whereClause} ORDER BY i.created_at DESC`,
    params
  );
}

async function updateIncidentDetails(id, fields) {
  const allowed = [];
  const params = [];

  if (fields.title !== undefined) {
    allowed.push('title = ?');
    params.push(fields.title);
  }
  if (fields.description !== undefined) {
    allowed.push('description = ?');
    params.push(fields.description);
  }
  if (fields.category !== undefined) {
    allowed.push('category = ?');
    params.push(fields.category);
  }
  if (fields.priority !== undefined) {
    allowed.push('priority = ?');
    params.push(fields.priority);
  }
  if (fields.locationId !== undefined) {
    allowed.push('location_id = ?');
    params.push(fields.locationId);
  }
  if (fields.locationText !== undefined) {
    allowed.push('location_text = ?');
    params.push(fields.locationText);
  }

  if (allowed.length === 0) {
    return findById(id);
  }

  params.push(id);
  await db.query(`UPDATE incidents SET ${allowed.join(', ')} WHERE id = ?`, params);
  return findById(id);
}

async function assignIncident(id, { departmentId, staffId, updatedBy, comment }) {
  const existing = await findById(id);
  if (!existing) {
    return null;
  }

  const nextStatus = existing.status === 'Pending' ? 'In Progress' : existing.status;

  await db.query(
    `UPDATE incidents
     SET department_id = ?,
         assigned_staff_id = ?,
         status = ?
     WHERE id = ?`,
    [departmentId !== undefined ? departmentId : existing.department_id, staffId !== undefined ? staffId : existing.assigned_staff_id, nextStatus, id]
  );

  await addIncidentUpdate({
    incidentId: id,
    updatedBy,
    oldStatus: existing.status,
    newStatus: nextStatus,
    comment: comment || 'Incident assigned to department/staff for resolution.'
  });

  return findById(id);
}

async function updateIncidentStatus(id, { status, resolutionNotes, updatedBy, comment }) {
  const existing = await findById(id);
  if (!existing) {
    return null;
  }

  const resolvedAtSql = status === 'Resolved' ? 'COALESCE(resolved_at, CURRENT_TIMESTAMP)' : 'NULL';
  await db.query(
    `UPDATE incidents
     SET status = ?,
         resolution_notes = COALESCE(?, resolution_notes),
         resolved_at = ${resolvedAtSql}
     WHERE id = ?`,
    [status, resolutionNotes || null, id]
  );

  await addIncidentUpdate({
    incidentId: id,
    updatedBy,
    oldStatus: existing.status,
    newStatus: status,
    comment: comment || `Status updated from ${existing.status} to ${status}.`
  });

  return findById(id);
}

async function deleteIncident(id) {
  const result = await db.query('DELETE FROM incidents WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

async function getAnalytics() {
  const [summaryRows, statusRows, categoryRows, departmentRows, recentRows] = await Promise.all([
    db.query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS in_progress,
        SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved,
        SUM(CASE WHEN status = 'Rejected' THEN 1 ELSE 0 END) AS rejected
      FROM incidents
    `),
    db.query(`SELECT status, COUNT(*) AS count FROM incidents GROUP BY status`),
    db.query(`SELECT category, COUNT(*) AS count FROM incidents GROUP BY category ORDER BY count DESC`),
    db.query(`
      SELECT COALESCE(d.name, 'Unassigned') AS department_name, COUNT(i.id) AS count
      FROM incidents i
      LEFT JOIN departments d ON i.department_id = d.id
      GROUP BY COALESCE(d.name, 'Unassigned')
      ORDER BY count DESC
    `),
    db.query(`
      SELECT DATE(created_at) AS date, COUNT(*) AS count
      FROM incidents
      GROUP BY DATE(created_at)
      ORDER BY DATE(created_at) DESC
      LIMIT 14
    `)
  ]);

  return {
    summary: summaryRows[0] || { total: 0, pending: 0, in_progress: 0, resolved: 0, rejected: 0 },
    byStatus: statusRows,
    byCategory: categoryRows,
    byDepartment: departmentRows,
    dailyTrend: recentRows.reverse()
  };
}

module.exports = {
  createIncident,
  addIncidentUpdate,
  getIncidentUpdates,
  findById,
  findByComplaintCode,
  listIncidents,
  updateIncidentDetails,
  assignIncident,
  updateIncidentStatus,
  deleteIncident,
  getAnalytics
};
