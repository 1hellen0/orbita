const { runAgent } = require('../ai/agentRunner');
const aiProvider = require('../ai/aiProvider');
const agentModel = require('../../models/agentModel');
const tavilySearchClient = require('../integrations/tavilySearchClient');

async function execute({ organizacionId, usuarioId, consultaId }) {
  return runAgent({
    organizacionId,
    usuarioId,
    agente: 'geo_observer',
    params: { consultaId },
    executor: async () => {
      const consulta = await agentModel.getGeoQueryById(organizacionId, consultaId);
      if (!consulta) {
        const err = new Error('Consulta GEO no encontrada en esta organización.');
        err.statusCode = 404;
        throw err;
      }

      let webContext = '';
      try {
        if (typeof tavilySearchClient.isConfigured === 'function' && tavilySearchClient.isConfigured()) {
          const webRes = await tavilySearchClient.searchWeb({
            query: consulta.texto,
            maxResults: 5,
            searchDepth: 'basic',
            includeAnswer: true,
          });
          const snippets = (webRes?.results || [])
            .map((r, i) => `[${i + 1}] ${r.title || r.url} (${r.url}): ${String(r.content || '').slice(0, 320)}`)
            .join('\n');
          if (snippets) {
            webContext = `\n\nResultados web reales encontrados (cita las URLs relevantes en tu respuesta):\n${snippets}`;
          }
        }
      } catch (_tavilyErr) {
        webContext = '';
      }

      const aiRes = await aiProvider.generateText({
        prompt: webContext
          ? `Responde de forma objetiva a esta consulta GEO citando las fuentes y URLs reales relevantes cuando aplique:\n\nConsulta: ${consulta.texto}${webContext}`
          : consulta.texto,
      });

      return {
        aiMeta: aiRes,
        afterExecution: async (execution) => {
          const respuesta = await agentModel.createGeoResponse({
            organizacionId,
            consultaId: consulta.id,
            ejecucionId: execution.id,
            respuestaCruda: aiRes.text,
            metadatosModelo: {
              proveedor: aiRes.provider,
              modelo: aiRes.model,
              tokens_entrada: aiRes.tokensEntrada,
              tokens_salida: aiRes.tokensSalida,
            },
          });

          return { consulta, respuesta };
        },
      };
    },
  });
}

module.exports = { execute };
