const { runAgent } = require('../ai/agentRunner');
const aiProvider = require('../ai/aiProvider');
const campaignModel = require('../../models/campaignModel');
const geoService = require('../geoService');
const agentModel = require('../../models/agentModel');

async function execute({ organizacionId, usuarioId, campanaId, tipo = 'contingencia' }) {
  return runAgent({
    organizacionId,
    usuarioId,
    agente: 'strategy_advisor',
    params: { campanaId, tipo },
    executor: async () => {
      const campana = await campaignModel.getCampaignById(organizacionId, campanaId);
      if (!campana) {
        const err = new Error('Campaña no encontrada en esta organización.');
        err.statusCode = 404;
        throw err;
      }

      const [metas, metricas, hallazgos, echoMap] = await Promise.all([
        campaignModel.listGoals(organizacionId, campanaId),
        campaignModel.listMetrics(organizacionId, campanaId),
        agentModel.listRecentFindings(organizacionId, 5),
        geoService.getEchoMap(organizacionId),
      ]);

      const aiRes = await aiProvider.generateStructured({
        systemInstruction:
          'Eres el Estratega y Recomendador de Órbita. Genera recomendaciones priorizadas ligadas a evidencia, etiquetadas para revisión humana. Devuelve JSON con { resumen, recomendaciones: [{ prioridad, accion, evidencia, requiere_aprobacion_humana: true }] }.',
        prompt: JSON.stringify({
          campana,
          metas,
          metricas,
          hallazgos_competencia: hallazgos,
          resumen_geo: echoMap.summary,
        }),
      });

      const parsed = aiRes.data || {};
      const resumen = parsed.resumen || 'Recomendaciones generadas para revisión humana.';
      const recomendaciones = Array.isArray(parsed.recomendaciones) ? parsed.recomendaciones : [];

      return {
        aiMeta: aiRes,
        afterExecution: async () => {
          const analisis = await agentModel.createCampaignAnalysis({
            organizacionId,
            campanaId: campana.id,
            tipo,
            resumen,
            recomendaciones,
            creadoPor: usuarioId,
          });
          return { analisis, revision_humana_requerida: true };
        },
      };
    },
  });
}

module.exports = { execute };
