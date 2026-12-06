const { runAgent } = require('../ai/agentRunner');
const aiProvider = require('../ai/aiProvider');
const campaignModel = require('../../models/campaignModel');

async function execute({ organizacionId, usuarioId, campanaId }) {
  return runAgent({
    organizacionId,
    usuarioId,
    agente: 'audience_analyst',
    params: { campanaId },
    executor: async () => {
      const campana = await campaignModel.getCampaignById(organizacionId, campanaId);
      if (!campana) {
        const err = new Error('Campaña no encontrada en esta organización.');
        err.statusCode = 404;
        throw err;
      }

      const aiRes = await aiProvider.generateStructured({
        systemInstruction:
          'Eres el Analista de Audiencia de Órbita. Genera segmentos, dolores, objeciones y preguntas sugeridas para el Observatorio GEO basadas en la campaña. Responde en JSON con { segmentos, dolores, objeciones, preguntas_geo_sugeridas }.',
        prompt: JSON.stringify({
          nombre: campana.nombre,
          descripcion: campana.descripcion,
          objetivo: campana.objetivo,
          publico_objetivo: campana.publico_objetivo,
        }),
      });

      return {
        aiMeta: aiRes,
        campana_id: campana.id,
        analisis_audiencia: aiRes.data,
        revision_humana_requerida: true,
      };
    },
  });
}

module.exports = { execute };
