const incidentModel = require('../models/incidentModel');
const locationModel = require('../models/locationModel');
const departmentModel = require('../models/departmentModel');
const staffModel = require('../models/staffModel');
const { generateComplaintCode } = require('../services/incidentService');
const { incidentsCreatedTotal } = require('../middleware/metrics');

async function createIncident(req, res, next) {
  try {
    const { title, description, category, priority, location_id, location_code, location_text } = req.body;

    let resolvedLocationId = location_id ? parseInt(location_id, 10) : null;
    let resolvedLocationText = location_text ? location_text.trim() : null;

    if (!resolvedLocationId && location_code) {
      const loc = await locationModel.findBySlugOrCode(location_code.trim());
      if (loc) {
        resolvedLocationId = loc.id;
        resolvedLocationText = resolvedLocationText || loc.name;
      }
    }

    const imagePath = req.file ? `/uploads/${req.file.filename}` : null;
    const complaintCode = generateComplaintCode();

    const incident = await incidentModel.createIncident({
      complaintCode,
      title: title.trim(),
      description: description.trim(),
      category: category || 'Other',
      priority: priority || 'Medium',
      locationId: resolvedLocationId,
      locationText: resolvedLocationText,
      reporterId: req.user.id,
      imagePath
    });

    incidentsCreatedTotal.inc({
      category: incident.category,
      priority: incident.priority
    });

    return res.status(201).json({
      success: true,
      message: 'Incident reported successfully.',
      data: incident
    });
  } catch (err) {
    return next(err);
  }
}

async function getIncidents(req, res, next) {
  try {
    const { status, category, priority, location_id, department_id, search } = req.query;
    const filters = {
      status,
      category,
      priority,
      locationId: location_id ? parseInt(location_id, 10) : undefined,
      departmentId: department_id ? parseInt(department_id, 10) : undefined,
      search: search ? search.trim() : undefined
    };

    if (req.user.role === 'student') {
      filters.reporterId = req.user.id;
    } else if (req.user.role === 'faculty' && req.user.department_id && !filters.departmentId) {
      // Faculty see incidents assigned to their department or reported by them;
      // if faculty has no department_id set, allow viewing campus incidents
      filters.facultyScopeDepartmentId = req.user.department_id;
      filters.userId = req.user.id;
    }

    const incidents = await incidentModel.listIncidents(filters);
    return res.status(200).json({
      success: true,
      count: incidents.length,
      data: incidents
    });
  } catch (err) {
    return next(err);
  }
}

async function getIncidentById(req, res, next) {
  try {
    const param = req.params.id;
    const isNumeric = /^\d+$/.test(param);
    const incident = isNumeric
      ? await incidentModel.findById(parseInt(param, 10))
      : await incidentModel.findByComplaintCode(param.trim().toUpperCase());

    if (!incident) {
      return res.status(404).json({
        success: false,
        message: 'Incident not found.'
      });
    }

    if (req.user.role === 'student' && incident.reporter_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view this incident.'
      });
    }

    return res.status(200).json({
      success: true,
      data: incident
    });
  } catch (err) {
    return next(err);
  }
}

async function trackIncidentByCode(req, res, next) {
  try {
    const code = req.params.code.trim().toUpperCase();
    const incident = /^\d+$/.test(code)
      ? await incidentModel.findById(parseInt(code, 10))
      : await incidentModel.findByComplaintCode(code);

    if (!incident) {
      return res.status(404).json({
        success: false,
        message: `No complaint found matching ID "${code}".`
      });
    }

    // Return sanitized tracking details (no private reporter email/phone)
    const { reporter_email: _email, ...trackable } = incident;
    return res.status(200).json({
      success: true,
      data: trackable
    });
  } catch (err) {
    return next(err);
  }
}

async function updateIncident(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await incidentModel.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }

    const isOwner = existing.reporter_id === req.user.id;
    const isAdminOrFaculty = req.user.role === 'admin' || req.user.role === 'faculty';

    if (!isAdminOrFaculty && (!isOwner || existing.status !== 'Pending')) {
      return res.status(403).json({
        success: false,
        message: 'You can only edit your own Pending incidents.'
      });
    }

    const updated = await incidentModel.updateIncidentDetails(id, {
      title: req.body.title !== undefined ? req.body.title.trim() : undefined,
      description: req.body.description !== undefined ? req.body.description.trim() : undefined,
      category: req.body.category,
      priority: req.body.priority,
      locationId: req.body.location_id !== undefined ? parseInt(req.body.location_id, 10) : undefined,
      locationText: req.body.location_text !== undefined ? req.body.location_text.trim() : undefined
    });

    return res.status(200).json({
      success: true,
      message: 'Incident updated successfully.',
      data: updated
    });
  } catch (err) {
    return next(err);
  }
}

async function assignIncident(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const { department_id, staff_id, comment } = req.body;

    if (department_id) {
      const dept = await departmentModel.findById(parseInt(department_id, 10));
      if (!dept) {
        return res.status(404).json({ success: false, message: 'Department not found.' });
      }
    }

    if (staff_id) {
      const staffMember = await staffModel.findById(parseInt(staff_id, 10));
      if (!staffMember) {
        return res.status(404).json({ success: false, message: 'Staff member not found.' });
      }
    }

    const updated = await incidentModel.assignIncident(id, {
      departmentId: department_id ? parseInt(department_id, 10) : null,
      staffId: staff_id ? parseInt(staff_id, 10) : null,
      updatedBy: req.user.id,
      comment: comment ? comment.trim() : undefined
    });

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Incident assigned successfully.',
      data: updated
    });
  } catch (err) {
    return next(err);
  }
}

async function updateIncidentStatus(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const { status, resolution_notes, comment } = req.body;

    const existing = await incidentModel.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }

    // Faculty may only update incidents within their department (if scoped) and cannot reject without admin
    if (req.user.role === 'faculty') {
      if (req.user.department_id && existing.department_id && existing.department_id !== req.user.department_id) {
        return res.status(403).json({
          success: false,
          message: 'Faculty can only update complaints assigned to their department.'
        });
      }
      if (status === 'Rejected') {
        return res.status(403).json({
          success: false,
          message: 'Only administrators can reject a complaint.'
        });
      }
    }

    const updated = await incidentModel.updateIncidentStatus(id, {
      status,
      resolutionNotes: resolution_notes ? resolution_notes.trim() : undefined,
      updatedBy: req.user.id,
      comment: comment ? comment.trim() : undefined
    });

    return res.status(200).json({
      success: true,
      message: 'Incident status updated successfully.',
      data: updated
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteIncident(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await incidentModel.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Incident not found.' });
    }

    const isAdmin = req.user.role === 'admin';
    const isOwnerPending = existing.reporter_id === req.user.id && existing.status === 'Pending';

    if (!isAdmin && !isOwnerPending) {
      return res.status(403).json({
        success: false,
        message: 'Only administrators or the reporter (while Pending) can delete this incident.'
      });
    }

    await incidentModel.deleteIncident(id);
    return res.status(200).json({
      success: true,
      message: 'Incident deleted successfully.'
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createIncident,
  getIncidents,
  getIncidentById,
  trackIncidentByCode,
  updateIncident,
  assignIncident,
  updateIncidentStatus,
  deleteIncident
};
