const express = require('express');
const organizationController = require('../controllers/organizationController');
const { authJwt } = require('../middlewares/authJwt');
const { requireRole } = require('../middlewares/requireRole');
const { requireOrgMembership } = require('../middlewares/requireOrgMembership');
const { validateBody } = require('../middlewares/validateRequest');

const router = express.Router();

const READ_ROLES = ['administrador', 'analista', 'cliente', 'auditor'];
const WRITE_ROLES = ['administrador', 'analista'];

router.get(
  '/organizations/brand-book',
  authJwt,
  requireRole(...READ_ROLES),
  requireOrgMembership,
  organizationController.getBrandBook
);

router.put(
  '/organizations/brand-book',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  organizationController.updateBrandBook
);

router.post(
  '/organizations/brand-book/pdf',
  authJwt,
  requireOrgMembership,
  requireRole(...WRITE_ROLES),
  validateBody([
    { field: 'pdfBase64', required: true, type: 'string', minLength: 10 },
    { field: 'filename', required: false, type: 'string', maxLength: 200 },
  ]),
  organizationController.uploadBrandBookPdf
);

module.exports = router;
