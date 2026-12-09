const { runAgent } = require('../ai/agentRunner');
const aiProvider = require('../ai/aiProvider');
const agentModel = require('../../models/agentModel');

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

      const aiRes = await aiProvider.generateText({
        prompt: consulta.texto,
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
