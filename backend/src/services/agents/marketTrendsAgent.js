const { runAgent } = require('../ai/agentRunner');
const aiProvider = require('../ai/aiProvider');
const braveSearchClient = require('../integrations/braveSearchClient');

async function execute({ organizacionId, usuarioId, sector, mercado, tema }) {
  const query = [sector, mercado, tema].filter(Boolean).join(' ');

  return runAgent({
    organizacionId,
    usuarioId,
    agente: 'market_trends',
    params: { sector, mercado, tema },
    executor: async () => {
      const fuentesObservadas = await braveSearchClient.searchWeb({ query, count: 5 });

      const aiRes = await aiProvider.generateStructured({
        systemInstruction:
          'Eres el Agente de Investigación de Mercado y Tendencias de Órbita. Sintetiza únicamente los resultados observados y cita las URLs reales entregadas. Responde en JSON con { resumen, tendencias: [{ titulo, evidencia, url_fuente }] }.',
        prompt: JSON.stringify({ sector, mercado, tema, fuentes_observadas: fuentesObservadas }),
      });

      return {
        aiMeta: aiRes,
        fuentes_observadas: fuentesObservadas,
        interpretacion_ia: aiRes.data,
        revision_humana_requerida: true,
      };
    },
  });
}

module.exports = { execute };
