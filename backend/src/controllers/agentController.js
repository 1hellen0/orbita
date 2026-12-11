const agentModel = require('../models/agentModel');
const marketTrendsAgent = require('../services/agents/marketTrendsAgent');
const audienceAgent = require('../services/agents/audienceAgent');
const competitiveIntelAgent = require('../services/agents/competitiveIntelAgent');
const geoObserverAgent = require('../services/agents/geoObserverAgent');
const mentionsEvidenceAgent = require('../services/agents/mentionsEvidenceAgent');
const campaignMonitorAgent = require('../services/agents/campaignMonitorAgent');
const strategyAdvisorAgent = require('../services/agents/strategyAdvisorAgent');
const teamSupervisionAgent = require('../services/agents/teamSupervisionAgent');
const campaignPilotAgent = require('../services/agents/campaignPilotAgent');

const AGENT_RUN_ROLES = ['administrador', 'analista'];

const AGENT_CATALOG = [
  { id: 'market_trends', nombre: 'Investigador de mercado y tendencias', endpoint: 'POST /api/agents/market-trends', roles: AGENT_RUN_ROLES },
  { id: 'audience_analyst', nombre: 'Analista de audiencia', endpoint: 'POST /api/agents/audience', roles: AGENT_RUN_ROLES },
  { id: 'competitive_intel', nombre: 'Inteligencia competitiva', endpoint: 'POST /api/agents/competitive-intel', roles: AGENT_RUN_ROLES },
  { id: 'geo_observer', nombre: 'Ejecutor del Observatorio GEO', endpoint: 'POST /api/agents/geo-observer', roles: AGENT_RUN_ROLES },
  { id: 'mentions_evidence', nombre: 'Analista de menciones y evidencias', endpoint: 'POST /api/agents/mentions-evidence', roles: AGENT_RUN_ROLES },
  { id: 'campaign_monitor', nombre: 'Monitor de salud de campaña', endpoint: 'POST /api/agents/campaign-monitor', roles: AGENT_RUN_ROLES },
  { id: 'conversational_history', nombre: 'Analista conversacional e histórico', endpoint: 'POST /api/conversations/:id/messages', roles: AGENT_RUN_ROLES },
  { id: 'strategy_advisor', nombre: 'Estratega y recomendador', endpoint: 'POST /api/agents/strategy-advisor', roles: AGENT_RUN_ROLES },
  { id: 'team_supervision', nombre: 'Supervisión de carga del equipo', endpoint: 'POST /api/agents/team-supervision', roles: ['administrador'] },
  { id: 'campaign_pilot', nombre: 'Piloto visual de campaña', endpoint: 'POST /api/agents/campaign-pilot', roles: AGENT_RUN_ROLES },
];

function orgId(req) {
  return (req.membership && req.membership.organizacion_id) || req.user.organizacion_id;
}

function listAgents(req, res) {
  return res.status(200).json({ items: AGENT_CATALOG });
}

async function listExecutions(req, res, next) {
  try {
    const items = await agentModel.listAiExecutions(orgId(req));
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function runMarketTrends(req, res, next) {
  try {
    const result = await marketTrendsAgent.execute({
      organizacionId: orgId(req),
      usuarioId: req.user.sub,
      ...req.body,
      conversacionId: req.body.conversacion_id || null,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function runAudience(req, res, next) {
  try {
    const result = await audienceAgent.execute({
      organizacionId: orgId(req),
      usuarioId: req.user.sub,
      campanaId: req.body.campana_id,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function runCompetitiveIntel(req, res, next) {
  try {
    const result = await competitiveIntelAgent.execute({
      organizacionId: orgId(req),
      usuarioId: req.user.sub,
      ...req.body,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function runGeoObserver(req, res, next) {
  try {
    const result = await geoObserverAgent.execute({
      organizacionId: orgId(req),
      usuarioId: req.user.sub,
      consultaId: req.body.consulta_id,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function runMentionsEvidence(req, res, next) {
  try {
    const result = await mentionsEvidenceAgent.execute({
      organizacionId: orgId(req),
      usuarioId: req.user.sub,
      respuestaId: req.body.respuesta_id,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function runCampaignMonitor(req, res, next) {
  try {
    const result = await campaignMonitorAgent.execute({
      organizacionId: orgId(req),
      usuarioId: req.user.sub,
      campanaId: req.body.campana_id,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function runStrategyAdvisor(req, res, next) {
  try {
    const result = await strategyAdvisorAgent.execute({
      organizacionId: orgId(req),
      usuarioId: req.user.sub,
      campanaId: req.body.campana_id,
      tipo: req.body.tipo || 'contingencia',
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function runTeamSupervision(req, res, next) {
  try {
    const result = await teamSupervisionAgent.runTeamSupervision({
      organizacionId: orgId(req),
      usuarioId: req.user.sub,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function runCampaignPilot(req, res, next) {
  try {
    const result = await campaignPilotAgent.runCampaignPilot({
      organizacionId: orgId(req),
      usuarioId: req.user.sub,
      contexto_texto: req.body.contexto_texto || '',
      estilo_diseno: req.body.estilo_diseno || '',
      producto_imagen_url: req.body.producto_imagen_url || '',
      nombre: req.body.nombre || '',
      objetivo: req.body.objetivo || '',
      audiencia: req.body.audiencia || '',
      presupuesto: req.body.presupuesto ?? null,
      canales: req.body.canales || [],
      duracion_dias: req.body.duracion_dias || 30,
      marca_o_producto: req.body.marca_o_producto || '',
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listAgents,
  listExecutions,
  runMarketTrends,
  runAudience,
  runCompetitiveIntel,
  runGeoObserver,
  runMentionsEvidence,
  runCampaignMonitor,
  runStrategyAdvisor,
  runTeamSupervision,
  runCampaignPilot,
};
