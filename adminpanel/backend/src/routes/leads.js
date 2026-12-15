const express = require('express');
const router = express.Router();
const {
  listLeads,
  getLeadById,
  createLead,
  verifyLead,
  assignLeadToEngineer,
  contactLead,
  rejectLead,
  updateLeadSchedule,
  deleteLead
} = require('../controllers/lead.controller');
const {
  authenticate,
  requireAdmin,
  requirePermission
} = require('../middleware/auth');

// List leads (role-filtered, requires leads, procurement, or BOQ requirement access)
router.get('/', authenticate, requirePermission('leads.view', 'procurement.view', 'requirements.create', 'requirements.view'), listLeads);

// Get single lead details
router.get('/:id', authenticate, requirePermission('leads.view', 'procurement.view', 'requirements.create', 'requirements.view'), getLeadById);

// Create lead manually
router.post('/', authenticate, requirePermission('leads.view'), createLead);

// Telecaller / Admin actions:
router.patch('/:id/contact', authenticate, requirePermission('leads.contact'), contactLead);
router.patch('/:id/verify', authenticate, requirePermission('leads.verify'), verifyLead);
router.patch('/:id/reject', authenticate, requirePermission('leads.reject'), rejectLead);
router.patch('/:id/schedule', authenticate, requirePermission('leads.view'), updateLeadSchedule);

// Lead assignment to Civil Engineer:
router.patch('/:id/assign', authenticate, requirePermission('leads.assign'), assignLeadToEngineer);

// Delete lead (Admin / Super Admin cleanup)
router.delete('/:id', authenticate, requireAdmin, deleteLead);

module.exports = router;

