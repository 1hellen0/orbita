const { runAgent } = require('../ai/agentRunner');
const aiProvider = require('../ai/aiProvider');
const tavilySearchClient = require('../integrations/tavilySearchClient');

async function execute({ organizacionId, usuarioId, sector, mercado, tema, consulta }) {
  const query = [sector, mercado, tema, consulta].filter(Boolean).join(' ');

  return runAgent({
    organizacionId,
    usuarioId,
    agente: 'market_trends',
    params: { sector, mercado, tema: tema || consulta || null },
    executor: async () => {
      const searchRes = await tavilySearchClient.searchWeb({ query, maxResults: 5 });
      const fuentesObservadas = (searchRes.results || []).map((r) => ({
        titulo: r.title,
        url_fuente: r.url,
        resumen_observado: r.description,
      }));

      const aiRes = await aiProvider.generateStructured({
        systemInstruction:
          'Eres el Agente de Investigación de Mercado y Tendencias de Órbita. Sintetiza únicamente los resultados observados y cita las URLs reales entregadas. Responde en JSON con { resumen, tendencias: [{ titulo, evidencia, url_fuente }] }.',
        prompt: JSON.stringify({
          sector,
          mercado,
          tema: tema || consulta || null,
          fuentes_observadas: fuentesObservadas,
        }),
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
