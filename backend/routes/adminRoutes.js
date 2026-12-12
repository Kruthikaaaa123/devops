const express = require('express');
const { body, param } = require('express-validator');
const adminController = require('../controllers/adminController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/analytics', authorizeRoles('admin', 'faculty'), adminController.getAnalytics);

router.get('/staff', authorizeRoles('admin', 'faculty'), adminController.listStaff);
router.post(
  '/staff',
  authorizeRoles('admin'),
  [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Staff name is required.'),
    body('email').trim().isEmail().withMessage('Valid staff email is required.'),
    body('department_id').isInt({ min: 1 }).withMessage('Department ID is required.'),
    body('designation').trim().notEmpty().withMessage('Designation is required.'),
    validateRequest
  ],
  adminController.createStaff
);

router.get('/users', authorizeRoles('admin'), adminController.listUsers);
router.post(
  '/users',
  authorizeRoles('admin'),
  [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Name is required.'),
    body('email').trim().isEmail().withMessage('Valid email is required.'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
    body('role').isIn(['student', 'faculty', 'admin']).withMessage('Role must be student, faculty, or admin.'),
    validateRequest
  ],
  adminController.createUserByAdmin
);

router.put(
  '/users/:id',
  authorizeRoles('admin'),
  [
    param('id').isInt({ min: 1 }).withMessage('Valid user ID required.'),
    body('role').optional().isIn(['student', 'faculty', 'admin']).withMessage('Invalid role.'),
    body('is_active').optional().isBoolean().withMessage('is_active must be boolean.'),
    validateRequest
  ],
  adminController.updateUser
);

module.exports = router;
