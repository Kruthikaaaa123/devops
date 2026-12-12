const express = require('express');
const { body, param } = require('express-validator');
const incidentController = require('../controllers/incidentController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { handleIncidentImageUpload } = require('../middleware/upload');
const validateRequest = require('../middleware/validate');
const { ALLOWED_CATEGORIES, ALLOWED_PRIORITIES, ALLOWED_STATUSES } = require('../services/incidentService');

const router = express.Router();

// Public complaint tracking endpoint by complaint code (e.g., CG-2026-XXXXXX)
router.get(
  '/track/:code',
  [
    param('code').trim().notEmpty().withMessage('Complaint code is required.'),
    validateRequest
  ],
  incidentController.trackIncidentByCode
);

router.use(authenticate);

router.post(
  '/',
  handleIncidentImageUpload,
  [
    body('title').trim().isLength({ min: 3, max: 180 }).withMessage('Title must be between 3 and 180 characters.'),
    body('description').trim().isLength({ min: 10, max: 3000 }).withMessage('Description must be at least 10 characters.'),
    body('category').optional().isIn(ALLOWED_CATEGORIES).withMessage('Invalid incident category.'),
    body('priority').optional().isIn(ALLOWED_PRIORITIES).withMessage('Invalid priority level.'),
    validateRequest
  ],
  incidentController.createIncident
);

router.get('/', incidentController.getIncidents);

router.get('/:id', incidentController.getIncidentById);

router.put(
  '/:id',
  [
    param('id').isInt({ min: 1 }).withMessage('Valid numeric incident ID is required.'),
    body('title').optional().trim().isLength({ min: 3, max: 180 }).withMessage('Title must be 3-180 characters.'),
    body('description').optional().trim().isLength({ min: 10, max: 3000 }).withMessage('Description must be at least 10 characters.'),
    body('category').optional().isIn(ALLOWED_CATEGORIES).withMessage('Invalid category.'),
    body('priority').optional().isIn(ALLOWED_PRIORITIES).withMessage('Invalid priority.'),
    validateRequest
  ],
  incidentController.updateIncident
);

router.put(
  '/:id/assign',
  authorizeRoles('admin'),
  [
    param('id').isInt({ min: 1 }).withMessage('Valid numeric incident ID is required.'),
    body('department_id').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Valid department ID required.'),
    body('staff_id').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Valid staff ID required.'),
    validateRequest
  ],
  incidentController.assignIncident
);

router.put(
  '/:id/status',
  authorizeRoles('admin', 'faculty'),
  [
    param('id').isInt({ min: 1 }).withMessage('Valid numeric incident ID is required.'),
    body('status').isIn(ALLOWED_STATUSES).withMessage('Status must be Pending, In Progress, Resolved, or Rejected.'),
    body('comment').optional().trim().isLength({ max: 1000 }).withMessage('Comment is too long.'),
    body('resolution_notes').optional().trim().isLength({ max: 2000 }).withMessage('Resolution notes too long.'),
    validateRequest
  ],
  incidentController.updateIncidentStatus
);

router.delete(
  '/:id',
  [
    param('id').isInt({ min: 1 }).withMessage('Valid numeric incident ID is required.'),
    validateRequest
  ],
  incidentController.deleteIncident
);

module.exports = router;
