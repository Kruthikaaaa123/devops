const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const userModel = require('../models/userModel');

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      department_id: user.department_id || null
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
}

async function register(req, res, next) {
  try {
    const { name, email, password, phone, campus_id_number, department_id } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await userModel.findByEmail(normalizedEmail);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Public registration is strictly for students to prevent privilege escalation
    const user = await userModel.createUser({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'student',
      departmentId: department_id || null,
      phone: phone ? phone.trim() : null,
      campusIdNumber: campus_id_number ? campus_id_number.trim() : null
    });

    const token = signToken(user);
    return res.status(201).json({
      success: true,
      message: 'Student account registered successfully.',
      data: {
        token,
        user
      }
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await userModel.findByEmail(normalizedEmail);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Contact campus administrator.'
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const token = signToken(user);
    const { password_hash: _removed, ...safeUser } = user;

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        token,
        user: safeUser
      }
    });
  } catch (err) {
    return next(err);
  }
}

async function getProfile(req, res, next) {
  try {
    const user = await userModel.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found.'
      });
    }

    return res.status(200).json({
      success: true,
      data: user
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  getProfile
};
