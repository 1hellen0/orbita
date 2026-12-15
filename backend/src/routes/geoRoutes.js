const express = require('express');
const geoController = require('../controllers/geoController');
const { authJwt } = require('../middlewares/authJwt');
const { requireRole } = require('../middlewares/requireRole');
const { requireOrgMembership } = require('../middlewares/requireOrgMembership');
const { validateBody } = require('../middlewares/validateRequest');

const router = express.Router();

const READ_ROLES = ['administrador', 'analista', 'cliente', 'auditor'];
const WRITE_ROLES = ['administrador', 'analista'];
const FREQUENCIES = ['bajo_demanda', 'diaria', 'semanal', 'mensual'];

router.get('/queries', authJwt, requireRole(...READ_ROLES), requireOrgMembership, geoController.listQueries);
router.post(
  '/queries',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'texto', required: true, type: 'string', minLength: 5 },
    { field: 'marca_id', required: false, type: 'uuid' },
    { field: 'frecuencia', required: false, enumValues: FREQUENCIES },
  ]),
  geoController.createQuery
);
router.patch(
  '/queries/:id',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'texto', required: false, type: 'string', minLength: 5 },
    { field: 'marca_id', required: false, type: 'uuid' },
    { field: 'frecuencia', required: false, enumValues: FREQUENCIES },
    { field: 'activa', required: false, type: 'boolean' },
  ]),
  geoController.updateQuery
);
router.delete(
  '/queries/:id',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  geoController.deleteQuery
);

router.delete(
  '/brands/:id',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  geoController.deleteBrand
);
router.delete(
  '/competitors/:id',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  geoController.deleteCompetitor
);

router.get('/executions', authJwt, requireRole(...READ_ROLES), requireOrgMembership, geoController.listExecutions);
router.get('/echo-map', authJwt, requireRole(...READ_ROLES), requireOrgMembership, geoController.getEchoMap);

module.exports = router;
