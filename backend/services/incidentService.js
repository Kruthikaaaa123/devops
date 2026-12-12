const crypto = require('crypto');

const ALLOWED_CATEGORIES = [
  'IT & Network',
  'Electrical',
  'Plumbing',
  'Infrastructure',
  'Safety & Security',
  'Cleanliness',
  'Equipment',
  'Other'
];

const ALLOWED_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const ALLOWED_STATUSES = ['Pending', 'In Progress', 'Resolved', 'Rejected'];

/**
 * Generate a unique human-readable complaint code like CG-2026-8F4A21.
 * @returns {string}
 */
function generateComplaintCode() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CG-${year}-${suffix}`;
}

module.exports = {
  ALLOWED_CATEGORIES,
  ALLOWED_PRIORITIES,
  ALLOWED_STATUSES,
  generateComplaintCode
};
