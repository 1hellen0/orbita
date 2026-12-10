const { runAgent } = require('../ai/agentRunner');
const aiProvider = require('../ai/aiProvider');
const tavilySearchClient = require('../integrations/tavilySearchClient');
const agentModel = require('../../models/agentModel');
const campaignModel = require('../../models/campaignModel');
const reportChatModel = require('../../models/reportChatModel');

const EXTERNAL_WEB_REGEX =
  /\b(oferta|ofertas|precio|precios|promocion|promociones|descuento|descuentos|competencia|competidor|competidores|marca|marcas|mercado|tendencia|tendencias|investigar|investigacion|buscar|internet|web|pagina|sitio|tienda|catalogo|producto|productos|campana publicitaria|anuncio|anuncios|ishop|apple|iphone|samsung|externo|externa)\b/i;

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function shouldRunWebFallback({ campanas, hallazgos, contenido }) {
  if ((!campanas || campanas.length === 0) && (!hallazgos || hallazgos.length === 0)) {
    return true;
  }
  return EXTERNAL_WEB_REGEX.test(normalizeText(contenido));
}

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

      let fuentesObservadas = [];
      let respuestaTavily = null;
      let busquedaWebEjecutada = false;

      if (shouldRunWebFallback({ campanas, hallazgos, contenido })) {
        try {
          const searchRes = await tavilySearchClient.searchWeb({
            query: contenido,
            maxResults: 6,
            searchDepth: 'advanced',
            includeAnswer: true,
          });
          const webResults = Array.isArray(searchRes?.results) ? searchRes.results : [];
          fuentesObservadas = webResults.map((r) => ({
            titulo: r.title || r.url,
            url_fuente: r.url,
            extracto: String(r.description || '').slice(0, 1400),
          }));
          respuestaTavily = searchRes?.answer || null;
          busquedaWebEjecutada = true;
        } catch (_err) {
          // Si Tavily no está configurado o falla temporalmente, continuamos con los datos internos disponibles
          busquedaWebEjecutada = false;
        }
      }

      const contextoUtilizado = {
        campanas_consultadas: campanas.map((c) => ({ id: c.id, nombre: c.nombre, estado: c.estado })),
        hallazgos_consultados: hallazgos.map((h) => ({ id: h.id, titulo: h.titulo, url_fuente: h.url_fuente })),
        ...(busquedaWebEjecutada
          ? {
              busqueda_web_automatica: true,
              fuentes_observadas: fuentesObservadas.map((f) => ({
                titulo: f.titulo,
                url_fuente: f.url_fuente,
              })),
            }
          : {}),
      };

      const aiRes = await aiProvider.generateText({
        systemInstruction:
          'Eres el Analista Conversacional de Órbita. Responde en español natural, directo y claro, SIN usar encabezados Markdown (#, ##, ###) ni asteriscos (**) crudos. Combina los datos internos de la organización (si existen) con los resultados reales y URLs encontrados en la búsqueda web (si se ejecutó). Basa tus afirmaciones únicamente en la información proporcionada, cita las fuentes y URLs relevantes, y advierte con honestidad si falta algún dato.',
        prompt: JSON.stringify({
          pregunta: contenido,
          contexto_interno: {
            campanas_consultadas: contextoUtilizado.campanas_consultadas,
            hallazgos_consultados: contextoUtilizado.hallazgos_consultados,
          },
          ...(busquedaWebEjecutada
            ? {
                busqueda_web: {
                  respuesta_tavily: respuestaTavily,
                  fuentes_web: fuentesObservadas,
                },
              }
            : {}),
        }),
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
