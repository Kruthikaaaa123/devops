const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const validateRequest = require('../middleware/validate');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Name must be between 2 and 120 characters.'),
    body('email').trim().isEmail().withMessage('Please provide a valid email address.'),
    body('password').isLength({ min: 6, max: 100 }).withMessage('Password must be at least 6 characters long.'),
    body('phone').optional({ nullable: true, checkFalsy: true }).isLength({ max: 25 }).withMessage('Phone number is too long.'),
    body('campus_id_number').optional({ nullable: true, checkFalsy: true }).isLength({ max: 50 }).withMessage('Campus ID is too long.'),
    validateRequest
  ],
  authController.register
);

router.post(
  '/login',
  [
    body('email').trim().isEmail().withMessage('Valid email is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
    validateRequest
  ],
  authController.login
);

router.get('/profile', authenticate, authController.getProfile);

module.exports = router;
