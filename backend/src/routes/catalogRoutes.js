const express = require('express');
const catalogController = require('../controllers/catalogController');
const { authJwt } = require('../middlewares/authJwt');
const { requireRole } = require('../middlewares/requireRole');
const { requireOrgMembership } = require('../middlewares/requireOrgMembership');
const { validateBody } = require('../middlewares/validateRequest');

const router = express.Router();

const READ_ROLES = ['administrador', 'analista', 'cliente', 'auditor'];
const WRITE_ROLES = ['administrador', 'analista'];

router.get('/brands', authJwt, requireRole(...READ_ROLES), requireOrgMembership, catalogController.listBrands);
router.post(
  '/brands',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'nombre', required: true, type: 'string', minLength: 2, maxLength: 180 },
    { field: 'dominio', required: false, type: 'string', maxLength: 500 },
    { field: 'sector', required: false, type: 'string', maxLength: 100 },
  ]),
  catalogController.createBrand
);
router.patch(
  '/brands/:id',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'nombre', required: false, type: 'string', minLength: 2, maxLength: 180 },
    { field: 'dominio', required: false, type: 'string', maxLength: 500 },
    { field: 'sector', required: false, type: 'string', maxLength: 100 },
    { field: 'activo', required: false, type: 'boolean' },
  ]),
  catalogController.updateBrand
);

router.get('/competitors', authJwt, requireRole(...READ_ROLES), requireOrgMembership, catalogController.listCompetitors);
router.post(
  '/competitors',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'nombre', required: true, type: 'string', minLength: 2, maxLength: 180 },
    { field: 'sitio_web', required: false, type: 'string', maxLength: 500 },
    { field: 'sector', required: false, type: 'string', maxLength: 100 },
  ]),
  catalogController.createCompetitor
);
router.patch(
  '/competitors/:id',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'nombre', required: false, type: 'string', minLength: 2, maxLength: 180 },
    { field: 'sitio_web', required: false, type: 'string', maxLength: 500 },
    { field: 'sector', required: false, type: 'string', maxLength: 100 },
    { field: 'activo', required: false, type: 'boolean' },
  ]),
  catalogController.updateCompetitor
);

module.exports = router;
