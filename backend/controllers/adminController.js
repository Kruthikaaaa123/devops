const bcrypt = require('bcryptjs');
const incidentModel = require('../models/incidentModel');
const userModel = require('../models/userModel');
const staffModel = require('../models/staffModel');

async function getAnalytics(_req, res, next) {
  try {
    const analytics = await incidentModel.getAnalytics();
    return res.status(200).json({
      success: true,
      data: analytics
    });
  } catch (err) {
    return next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const users = await userModel.listUsers({
      role: req.query.role,
      search: req.query.search
    });
    return res.status(200).json({
      success: true,
      count: users.length,
      data: users
    });
  } catch (err) {
    return next(err);
  }
}

async function createUserByAdmin(req, res, next) {
  try {
    const { name, email, password, role, department_id, phone, campus_id_number } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await userModel.findByEmail(normalizedEmail);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Email already registered.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await userModel.createUser({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: role || 'student',
      departmentId: department_id || null,
      phone: phone || null,
      campusIdNumber: campus_id_number || null
    });

    return res.status(201).json({
      success: true,
      message: 'User created successfully.',
      data: user
    });
  } catch (err) {
    return next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await userModel.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const updated = await userModel.updateUserRoleAndStatus(id, {
      role: req.body.role,
      departmentId: req.body.department_id !== undefined ? req.body.department_id : existing.department_id,
      isActive: req.body.is_active !== undefined ? (req.body.is_active ? 1 : 0) : undefined
    });

    return res.status(200).json({
      success: true,
      message: 'User updated successfully.',
      data: updated
    });
  } catch (err) {
    return next(err);
  }
}

async function listStaff(req, res, next) {
  try {
    const staff = await staffModel.listAll({
      departmentId: req.query.department_id ? parseInt(req.query.department_id, 10) : undefined
    });
    return res.status(200).json({
      success: true,
      count: staff.length,
      data: staff
    });
  } catch (err) {
    return next(err);
  }
}

async function createStaff(req, res, next) {
  try {
    const { name, email, phone, department_id, designation, specialization } = req.body;
    const staff = await staffModel.createStaff({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone ? phone.trim() : null,
      departmentId: parseInt(department_id, 10),
      designation: designation.trim(),
      specialization: specialization ? specialization.trim() : null
    });

    return res.status(201).json({
      success: true,
      message: 'Staff member added successfully.',
      data: staff
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'A staff member with this email already exists.'
      });
    }
    return next(err);
  }
}

module.exports = {
  getAnalytics,
  listUsers,
  createUserByAdmin,
  updateUser,
  listStaff,
  createStaff
};
