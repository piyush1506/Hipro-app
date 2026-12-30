const express = require('express');
const router = express.Router();
const {
  sendRFQ,
  getVendorRFQs,
  respondToRFQ,
  compareRFQsForRequirement,
  assignVendorRFQ
} = require('../controllers/rfq.controller');
const {
  authenticate,
  requirePermission,
  requireVendor
} = require('../middleware/auth');

// Purchase Person / Civil Engineer sends RFQ to vendors
router.post('/send', authenticate, (req, res, next) => {
  const perms = Array.isArray(req.user?.permissions) ? req.user.permissions : [];
  const role = String(req.user?.role || '').toUpperCase();
  const isLabor = String(req.body?.type || '').toUpperCase() === 'LABOR';
  if (
    role === 'SUPER_ADMIN' ||
    role === 'ADMIN' ||
    perms.includes('*') ||
    perms.includes('procurement.send_rfq') ||
    (isLabor && perms.includes('labor.send_rfq'))
  ) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: 'You do not have permission to send this RFQ.'
  });
}, sendRFQ);

// Vendor views their RFQs
router.get('/vendor/inbox', authenticate, requireVendor, getVendorRFQs);

// Vendor responds to RFQ with quotation
router.patch('/:id/respond', authenticate, requireVendor, respondToRFQ);

// Compare RFQs for a specific requirement
router.get('/compare/:requirementId', authenticate, requirePermission('procurement.compare'), compareRFQsForRequirement);

// Assign winning vendor from RFQs
router.patch('/:id/assign', authenticate, requirePermission('procurement.assign'), assignVendorRFQ);

module.exports = router;

