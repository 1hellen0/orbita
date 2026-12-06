const express = require('express');
const governanceController = require('../controllers/governanceController');
const { authJwt } = require('../middlewares/authJwt');
const { requireRole } = require('../middlewares/requireRole');
const { requireOrgMembership } = require('../middlewares/requireOrgMembership');
const { validateBody } = require('../middlewares/validateRequest');

const router = express.Router();

router.get('/legal', governanceController.getLegal);

router.post(
  '/deletion-requests',
  authJwt,
  validateBody([
    { field: 'password', required: true, type: 'string', minLength: 1 },
    { field: 'motivo', required: false, type: 'string', maxLength: 1000 },
  ]),
  governanceController.requestDeletion
);

router.get(
  '/audit-logs',
  authJwt,
  requireRole('administrador', 'auditor'),
  requireOrgMembership,
  governanceController.getAuditLogs
);

module.exports = router;
