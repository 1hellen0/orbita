const { generateStructured } = require('../ai/aiProvider');
const { runAgent } = require('../ai/agentRunner');
const campaignService = require('../campaignService');

async function runTeamSupervision({ organizacionId, usuarioId }) {
  const workload = await campaignService.getTeamWorkload(organizacionId);

  return runAgent({
    organizacionId,
    usuarioId,
    agente: 'team_supervision',
    params: { totalMiembros: workload.miembros.length },
    executor: async () => {
      const systemInstruction =
        'Eres el agente de supervisión ejecutiva de equipo de Órbita. Analiza la carga real de campañas y tareas de los miembros de la organización. Devuelve estrictamente un JSON con las claves: resumen_general (string), carga_por_usuario (array de { nombre, rol, estado_carga, detalle }), cuellos_de_botella (array de strings) y recomendaciones (array de strings accionables). Nunca inventes usuarios ni campañas fuera de los datos provistos.';

      const prompt = `Datos reales de carga del equipo de la organización:\n${JSON.stringify(
        workload.miembros,
        null,
        2
      )}\n\nGenera el diagnóstico ejecutivo y recomendaciones de reasignación o balanceo.`;

      const aiRes = await generateStructured({ prompt, systemInstruction });
      const parsed = aiRes.data || {};

      return {
        aiMeta: aiRes,
        resultado: {
          resumen_general: parsed.resumen_general || aiRes.text || 'Diagnóstico generado.',
          carga_por_usuario: Array.isArray(parsed.carga_por_usuario)
            ? parsed.carga_por_usuario
            : [],
          cuellos_de_botella: Array.isArray(parsed.cuellos_de_botella)
            ? parsed.cuellos_de_botella
            : [],
          recomendaciones: Array.isArray(parsed.recomendaciones) ? parsed.recomendaciones : [],
          revision_humana_requerida: true,
        },
      };
    },
  });
}

module.exports = { runTeamSupervision };
