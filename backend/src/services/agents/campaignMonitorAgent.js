const { runAgent } = require('../ai/agentRunner');
const aiProvider = require('../ai/aiProvider');
const campaignModel = require('../../models/campaignModel');
const { calculateKpiDeviation } = require('../campaignService');

async function execute({ organizacionId, usuarioId, campanaId }) {
  return runAgent({
    organizacionId,
    usuarioId,
    agente: 'campaign_monitor',
    params: { campanaId },
    executor: async () => {
      const campana = await campaignModel.getCampaignById(organizacionId, campanaId);
      if (!campana) {
        const err = new Error('Campaña no encontrada en esta organización.');
        err.statusCode = 404;
        throw err;
      }

      const [metas, metricas, alertas] = await Promise.all([
        campaignModel.listGoals(organizacionId, campanaId),
        campaignModel.listMetrics(organizacionId, campanaId),
        campaignModel.listAlertsByCampaign(organizacionId, campanaId),
      ]);

      const desviaciones = metas.map((meta) => {
        const latest = metricas.find(
          (m) => m.nombre_metrica.toLowerCase() === meta.nombre_metrica.toLowerCase()
        );
        return {
          nombre_metrica: meta.nombre_metrica,
          umbral_desviacion_pct: meta.umbral_desviacion_pct,
          calculo: latest ? calculateKpiDeviation(latest.valor, meta.valor_objetivo) : null,
        };
      });

      const aiRes = await aiProvider.generateStructured({
        systemInstruction:
          'Eres el Monitor de Salud de Campaña de Órbita. Explica las desviaciones ya calculadas de forma determinista sin inventar cifras. Indica si faltan métricas. Devuelve JSON con { estado_salud, diagnostico, hipotesis_revisables, datos_faltantes }.',
        prompt: JSON.stringify({ campana, metas, metricas, desviaciones, alertas }),
      });

      return {
        aiMeta: aiRes,
        campana_id: campana.id,
        desviaciones_calculadas: desviaciones,
        diagnostico_ia: aiRes.data,
        revision_humana_requerida: true,
      };
    },
  });
}

module.exports = { execute };
