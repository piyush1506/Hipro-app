const express = require('express');
const router = express.Router();
const {
  loginStaff,
  getStaffProfile,
  listStaff,
  listEngineers,
  createStaff,
  updateStaff,
  deleteStaff
} = require('../controllers/staff.controller');
const {
  authenticate,
  requireAdmin,
  requirePermission
} = require('../middleware/auth');

// Public route: Unified Staff Login
router.post('/login', loginStaff);

// Authenticated route: Get current staff profile
router.get('/me', authenticate, getStaffProfile);

// Operational engineer picker for assigning Inspection Requests
router.get('/engineers', authenticate, requirePermission('leads.assign', 'requests.view', 'rbac.manage'), listEngineers);

// RBAC management routes: Super Admin or any role with rbac.manage can view.
// Mutations remain Super Admin only to prevent privilege escalation through role assignment.
router.get('/', authenticate, requirePermission('rbac.manage'), listStaff);
router.post('/', authenticate, requireAdmin, createStaff);
router.put('/:id', authenticate, requireAdmin, updateStaff);
router.delete('/:id', authenticate, requireAdmin, deleteStaff);

module.exports = router;

