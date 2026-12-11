const express = require('express');
const organizationController = require('../controllers/organizationController');
const { authJwt } = require('../middlewares/authJwt');
const { requireRole } = require('../middlewares/requireRole');
const { requireOrgMembership } = require('../middlewares/requireOrgMembership');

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

module.exports = router;
