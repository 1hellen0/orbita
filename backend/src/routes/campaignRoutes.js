const express = require('express');
const campaignController = require('../controllers/campaignController');
const { authJwt } = require('../middlewares/authJwt');
const { requireRole } = require('../middlewares/requireRole');
const { requireOrgMembership } = require('../middlewares/requireOrgMembership');
const { validateBody } = require('../middlewares/validateRequest');

const router = express.Router();

const READ_ROLES = ['administrador', 'analista', 'cliente', 'auditor'];
const WRITE_ROLES = ['administrador', 'analista'];
const CAMPAIGN_STATES = ['borrador', 'planificacion', 'activa', 'pausada', 'completada', 'cancelada'];
const ALERT_STATES = ['pendiente', 'vista', 'resuelta'];

router.get('/campaigns', authJwt, requireRole(...READ_ROLES), requireOrgMembership, campaignController.listCampaigns);
router.post(
  '/campaigns',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'nombre', required: true, type: 'string', minLength: 2, maxLength: 180 },
    { field: 'marca_id', required: false, type: 'uuid' },
    { field: 'estado', required: false, enumValues: CAMPAIGN_STATES },
  ]),
  campaignController.createCampaign
);
router.get(
  '/campaigns/team-workload',
  authJwt,
  requireOrgMembership,
  requireRole('administrador'),
  campaignController.getTeamWorkload
);
router.get(
  '/campaigns/team-activity',
  authJwt,
  requireOrgMembership,
  requireRole('administrador'),
  campaignController.getTeamActivity
);
router.post(
  '/campaigns/pilot-commit',
  authJwt,
  requireOrgMembership,
  requireRole(...WRITE_ROLES),
  validateBody([
    { field: 'nombre', required: true, type: 'string', minLength: 2, maxLength: 180 },
  ]),
  campaignController.commitPilot
);
router.get('/campaigns/:id', authJwt, requireRole(...READ_ROLES), requireOrgMembership, campaignController.getCampaignById);
router.patch(
  '/campaigns/:id',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'nombre', required: false, type: 'string', minLength: 2, maxLength: 180 },
    { field: 'objetivo', required: false, type: 'string' },
    { field: 'audiencia', required: false, type: 'string' },
    { field: 'publico_objetivo', required: false, type: 'string' },
    { field: 'marca_id', required: false, type: 'uuid' },
    { field: 'estado', required: false, enumValues: CAMPAIGN_STATES },
  ]),
  campaignController.updateCampaign
);
router.delete(
  '/campaigns/:id',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  campaignController.deleteCampaign
);

router.get('/campaigns/:id/tasks', authJwt, requireRole(...READ_ROLES), requireOrgMembership, campaignController.listTasks);
router.post(
  '/campaigns/:id/tasks',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'titulo', required: true, type: 'string', minLength: 2, maxLength: 180 },
    { field: 'asignada_a', required: false, type: 'uuid' },
  ]),
  campaignController.createTask
);
router.patch(
  '/campaigns/:id/tasks/:taskId',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'titulo', required: false, type: 'string', minLength: 2, maxLength: 180 },
    { field: 'asignada_a', required: false, type: 'uuid' },
    { field: 'completada', required: false, type: 'boolean' },
  ]),
  campaignController.updateTask
);
router.delete(
  '/campaigns/:id/tasks/:taskId',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  campaignController.deleteTask
);

router.get('/campaigns/:id/goals', authJwt, requireRole(...READ_ROLES), requireOrgMembership, campaignController.listGoals);
router.post(
  '/campaigns/:id/goals',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'nombre_metrica', required: true, type: 'string', maxLength: 100 },
    { field: 'valor_objetivo', required: true },
  ]),
  campaignController.createGoal
);
router.patch(
  '/campaigns/:id/goals/:goalId',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([{ field: 'nombre_metrica', required: false, type: 'string', maxLength: 100 }]),
  campaignController.updateGoal
);
router.delete(
  '/campaigns/:id/goals/:goalId',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  campaignController.deleteGoal
);

router.get('/campaigns/:id/metrics', authJwt, requireRole(...READ_ROLES), requireOrgMembership, campaignController.listMetrics);
router.post(
  '/campaigns/:id/metrics',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'nombre_metrica', required: true, type: 'string', maxLength: 100 },
    { field: 'valor', required: true },
  ]),
  campaignController.recordMetric
);
router.delete(
  '/campaigns/:id/metrics/:metricId',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  campaignController.deleteMetric
);

router.get('/campaigns/:id/alerts', authJwt, requireRole(...READ_ROLES), requireOrgMembership, campaignController.listAlerts);
router.get('/campaigns/:id/analysis', authJwt, requireRole(...READ_ROLES), requireOrgMembership, campaignController.listAnalyses);
router.patch(
  '/alerts/:alertId/status',
  authJwt,
  requireRole(...WRITE_ROLES),
  requireOrgMembership,
  validateBody([{ field: 'estado', required: true, enumValues: ALERT_STATES }]),
  campaignController.updateAlertStatus
);

module.exports = router;
