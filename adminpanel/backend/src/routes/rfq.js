const express = require('express');
const router = express.Router();
const {
  receiveRFQs, resendRFQ,
  matchingVendors,
  sendRFQ,
  getVendorRFQs,
  respondToRFQ,
  compareRFQsForRequirement,
  assignVendorRFQ
} = require('../controllers/rfq.controller');
const {
  authenticate,
  requirePermission,
  requireApprovedVendor, requireVendor
} = require('../middleware/auth');

// Purchase Person / Civil Engineer sends RFQ to vendors
router.get('/matching', authenticate, canInvite, matchingVendors);
function canInvite(req, res, next) {
  const perms = Array.isArray(req.user?.permissions) ? req.user.permissions : [];
  const role = String(req.user?.role || '').toUpperCase();
  const isLabor = String((req.method === 'GET' ? req.query.type : req.body?.type) || '').toUpperCase() === 'LABOR';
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
}
router.post('/send', authenticate, canInvite, sendRFQ);
router.post('/:id/resend', authenticate, canInvite, resendRFQ);
router.post('/vendor/receipts', authenticate, requireVendor, requireApprovedVendor, receiveRFQs);

// Vendor views their RFQs
router.get('/vendor/inbox', authenticate, requireVendor, getVendorRFQs);

// Vendor responds to RFQ with quotation
router.patch('/:id/respond', authenticate, requireVendor, respondToRFQ);

// Compare RFQs for a specific requirement
router.get('/compare/:requirementId', authenticate, requirePermission('procurement.compare'), compareRFQsForRequirement);

// Assign winning vendor from RFQs
router.patch('/:id/assign', authenticate, requirePermission('procurement.assign'), assignVendorRFQ);

module.exports = router;

