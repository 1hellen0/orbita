const express = require('express');
const agentController = require('../controllers/agentController');
const { authJwt } = require('../middlewares/authJwt');
const { requireRole } = require('../middlewares/requireRole');
const { requireOrgMembership } = require('../middlewares/requireOrgMembership');
const { validateBody } = require('../middlewares/validateRequest');

const router = express.Router();

const EXEC_READ_ROLES = ['administrador', 'analista', 'auditor'];
const AGENT_RUN_ROLES = ['administrador', 'analista'];

router.get('/', authJwt, requireOrgMembership, agentController.listAgents);
router.get(
  '/executions',
  authJwt,
  requireRole(...EXEC_READ_ROLES),
  requireOrgMembership,
  agentController.listExecutions
);

router.post(
  '/market-trends',
  authJwt,
  requireRole(...AGENT_RUN_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'pregunta', required: false, type: 'string', maxLength: 500 },
    { field: 'query', required: false, type: 'string', maxLength: 500 },
    { field: 'consulta', required: false, type: 'string', maxLength: 500 },
    { field: 'tema', required: false, type: 'string', maxLength: 500 },
    { field: 'industria', required: false, type: 'string', maxLength: 500 },
    { field: 'sector', required: false, type: 'string', maxLength: 500 },
    { field: 'mercado', required: false, type: 'string', maxLength: 500 },
    { field: 'conversacion_id', required: false, type: 'uuid' },
  ]),
  agentController.runMarketTrends
);

router.post(
  '/audience',
  authJwt,
  requireRole(...AGENT_RUN_ROLES),
  requireOrgMembership,
  validateBody([{ field: 'campana_id', required: true, type: 'uuid' }]),
  agentController.runAudience
);

router.post(
  '/competitive-intel',
  authJwt,
  requireRole(...AGENT_RUN_ROLES),
  requireOrgMembership,
  validateBody([{ field: 'consulta', required: true, type: 'string', minLength: 3 }]),
  agentController.runCompetitiveIntel
);

router.post(
  '/geo-observer',
  authJwt,
  requireRole(...AGENT_RUN_ROLES),
  requireOrgMembership,
  validateBody([{ field: 'consulta_id', required: true, type: 'uuid' }]),
  agentController.runGeoObserver
);

router.post(
  '/mentions-evidence',
  authJwt,
  requireRole(...AGENT_RUN_ROLES),
  requireOrgMembership,
  validateBody([{ field: 'respuesta_id', required: true, type: 'uuid' }]),
  agentController.runMentionsEvidence
);

router.post(
  '/campaign-monitor',
  authJwt,
  requireRole(...AGENT_RUN_ROLES),
  requireOrgMembership,
  validateBody([{ field: 'campana_id', required: true, type: 'uuid' }]),
  agentController.runCampaignMonitor
);

router.post(
  '/strategy-advisor',
  authJwt,
  requireRole(...AGENT_RUN_ROLES),
  requireOrgMembership,
  validateBody([{ field: 'campana_id', required: true, type: 'uuid' }]),
  agentController.runStrategyAdvisor
);

router.post(
  '/team-supervision',
  authJwt,
  requireOrgMembership,
  requireRole('administrador'),
  agentController.runTeamSupervision
);

router.post(
  '/campaign-pilot',
  authJwt,
  requireOrgMembership,
  requireRole(...AGENT_RUN_ROLES),
  validateBody([
    { field: 'contexto_texto', required: false, type: 'string', minLength: 10, maxLength: 15000 },
    { field: 'estilo_diseno', required: false, type: 'string', maxLength: 500 },
    { field: 'producto_imagen_url', required: false, type: 'string', maxLength: 2500000 },
    { field: 'nombre', required: false, type: 'string', minLength: 2, maxLength: 180 },
    { field: 'objetivo', required: false, type: 'string', minLength: 3 },
    { field: 'audiencia', required: false, type: 'string', minLength: 2 },
  ]),
  (req, res, next) => {
    const hasContext =
      typeof req.body?.contexto_texto === 'string' && req.body.contexto_texto.trim().length >= 10;
    const hasFields =
      typeof req.body?.nombre === 'string' &&
      req.body.nombre.trim().length >= 2 &&
      typeof req.body?.objetivo === 'string' &&
      req.body.objetivo.trim().length >= 3 &&
      typeof req.body?.audiencia === 'string' &&
      req.body.audiencia.trim().length >= 2;
    if (!hasContext && !hasFields) {
      return res.status(400).json({
        error: 'Datos de entrada inválidos.',
        details: [
          "Debes enviar 'contexto_texto' (mínimo 10 caracteres) o completar 'nombre', 'objetivo' y 'audiencia'.",
        ],
      });
    }
    return next();
  },
  agentController.runCampaignPilot
);

module.exports = router;
