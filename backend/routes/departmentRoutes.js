const express = require('express');
const { body } = require('express-validator');
const departmentController = require('../controllers/departmentController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.get('/', departmentController.getDepartments);

router.post(
  '/',
  authenticate,
  authorizeRoles('admin'),
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Department name is required.'),
    body('code').trim().isLength({ min: 2, max: 20 }).withMessage('Department code is required.'),
    body('contact_email').optional({ checkFalsy: true }).isEmail().withMessage('Invalid contact email.'),
    validateRequest
  ],
  departmentController.createDepartment
);

module.exports = router;
