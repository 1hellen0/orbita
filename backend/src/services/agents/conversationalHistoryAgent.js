const { runAgent } = require('../ai/agentRunner');
const aiProvider = require('../ai/aiProvider');
const agentModel = require('../../models/agentModel');
const campaignModel = require('../../models/campaignModel');
const reportChatModel = require('../../models/reportChatModel');

async function execute({ organizacionId, usuarioId, rol, conversacionId, contenido }) {
  const conv = await reportChatModel.getConversationById(organizacionId, conversacionId);
  if (!conv) {
    const err = new Error('Conversación no encontrada en esta organización.');
    err.statusCode = 404;
    throw err;
  }
  if (rol === 'cliente' && conv.usuario_id !== usuarioId) {
    const err = new Error('Solo puedes escribir en tus propias conversaciones.');
    err.statusCode = 403;
    throw err;
  }

  return runAgent({
    organizacionId,
    usuarioId,
    agente: 'conversational_history',
    params: { conversacionId },
    executor: async () => {
      const [campanas, hallazgos] = await Promise.all([
        campaignModel.listCampaigns(organizacionId),
        agentModel.listRecentFindings(organizacionId, 10),
      ]);

      const mensajeUsuario = await agentModel.createChatMessage({
        organizacionId,
        conversacionId,
        rol: 'usuario',
        contenido,
      });

      const contextoUtilizado = {
        campanas_consultadas: campanas.map((c) => ({ id: c.id, nombre: c.nombre, estado: c.estado })),
        hallazgos_consultados: hallazgos.map((h) => ({ id: h.id, titulo: h.titulo, url_fuente: h.url_fuente })),
      };

      const aiRes = await aiProvider.generateText({
        systemInstruction:
          'Eres el Analista Conversacional de Órbita. Responde únicamente usando los datos reales de la organización proporcionados. Declara qué datos usaste y advierte claramente si falta información.',
        prompt: JSON.stringify({ pregunta: contenido, contexto: contextoUtilizado }),
      });

      const mensajeAsistente = await agentModel.createChatMessage({
        organizacionId,
        conversacionId,
        rol: 'asistente',
        contenido: aiRes.text,
        contextoUtilizado,
      });

      return {
        aiMeta: aiRes,
        mensaje_usuario: mensajeUsuario,
        mensaje_asistente: mensajeAsistente,
      };
    },
  });
}

module.exports = { execute };
