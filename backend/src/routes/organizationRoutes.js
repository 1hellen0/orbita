const express = require('express');
const organizationController = require('../controllers/organizationController');
const { authJwt } = require('../middlewares/authJwt');
const { requireRole } = require('../middlewares/requireRole');
const { requireOrgMembership } = require('../middlewares/requireOrgMembership');
const { validateBody } = require('../middlewares/validateRequest');

const router = express.Router();

const READ_ROLES = ['administrador', 'analista', 'cliente', 'auditor'];
const WRITE_ROLES = ['administrador', 'analista'];
const ORG_ROLES = ['administrador', 'analista', 'cliente', 'auditor'];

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

router.get(
  '/organizations/members',
  authJwt,
  requireOrgMembership,
  requireRole('administrador'),
  organizationController.listMembers
);

router.post(
  '/organizations/members',
  authJwt,
  requireOrgMembership,
  requireRole('administrador'),
  validateBody([
    { field: 'nombre', required: true, type: 'string', minLength: 2, maxLength: 150 },
    { field: 'correo', required: true, type: 'email', maxLength: 255 },
    { field: 'password', required: true, type: 'string', minLength: 6, maxLength: 128 },
    { field: 'rol', required: true, enumValues: ORG_ROLES },
  ]),
  organizationController.createMember
);

router.patch(
  '/organizations/members/:userId',
  authJwt,
  requireOrgMembership,
  requireRole('administrador'),
  validateBody([
    { field: 'rol', required: false, enumValues: ORG_ROLES },
    { field: 'activo', required: false, type: 'boolean' },
  ]),
  organizationController.updateMember
);

router.delete(
  '/organizations/members/:userId',
  authJwt,
  requireOrgMembership,
  requireRole('administrador'),
  organizationController.deleteMember
);

module.exports = router;
