const { runAgent } = require('../ai/agentRunner');
const aiProvider = require('../ai/aiProvider');
const tavilySearchClient = require('../integrations/tavilySearchClient');
const agentModel = require('../../models/agentModel');
const reportChatModel = require('../../models/reportChatModel');

const MAX_TEXTO = 500;
const MAX_RESPUESTA = 4000;

// Convierte cualquier valor en texto legible. Nunca devuelve "[object Object]".
function toText(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(toText).filter(Boolean).join('; ');
  if (typeof value === 'object') {
    for (const key of ['texto', 'text', 'resumen', 'descripcion', 'titulo', 'evidencia']) {
      if (value[key] !== undefined) {
        const t = toText(value[key]);
        if (t) return t;
      }
    }
    return Object.values(value).map(toText).filter(Boolean).join(' ');
  }
  return '';
}

function firstTextWithLimit(limite, values) {
  for (const v of values) {
    const t = toText(v);
    if (t) return t.slice(0, limite);
  }
  return '';
}

function firstText(...values) {
  return firstTextWithLimit(MAX_TEXTO, values);
}

// Resumen de la respuesta: límite amplio para no cortar frases.
function firstLongText(...values) {
  return firstTextWithLimit(MAX_RESPUESTA, values);
}

function isHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

function normalizeTendencias(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((t) => {
      if (!t || typeof t !== 'object') {
        const titulo = toText(t).slice(0, 200);
        return { titulo, evidencia: '', url_fuente: null };
      }
      return {
        titulo: toText(t.titulo).slice(0, 200) || 'Tendencia',
        evidencia: toText(t.evidencia).slice(0, MAX_TEXTO),
        url_fuente: isHttpUrl(t.url_fuente) ? t.url_fuente.trim() : null,
      };
    })
    .filter((t) => t.titulo || t.evidencia);
}

/**
 * Investigación de mercado con Tavily + síntesis de IA.
 * Acepta pregunta / query / consulta / tema / industria / sector (cualquiera basta)
 * y mercado opcional. La pregunta real del usuario se usa tal cual para buscar.
 * Siempre devuelve `respuesta` (texto no vacío), `interpretacion_ia` y `fuentes_observadas`.
 */
async function execute({
  organizacionId,
  usuarioId,
  pregunta,
  query,
  consulta,
  tema,
  industria,
  sector,
  mercado,
  conversacionId = null,
}) {
  const preguntaUsuario = firstText(pregunta, query, consulta, tema, industria, sector);
  if (preguntaUsuario.length < 2) {
    const err = new Error('Escribe una pregunta o tema para investigar.');
    err.statusCode = 400;
    throw err;
  }

  const contexto = firstText(industria, sector);
  const partesBusqueda = [preguntaUsuario];
  const mercadoTexto = firstText(mercado);
  if (mercadoTexto && mercadoTexto.toLowerCase() !== preguntaUsuario.toLowerCase()) {
    partesBusqueda.push(mercadoTexto);
  }
  const consultaBusqueda = partesBusqueda.join(' ');

  if (conversacionId) {
    const conversacion = await reportChatModel.getConversationById(organizacionId, conversacionId);
    if (!conversacion) {
      const err = new Error('La conversación no existe en esta organización.');
      err.statusCode = 404;
      throw err;
    }
  }

  return runAgent({
    organizacionId,
    usuarioId,
    agente: 'market_trends',
    params: { pregunta: preguntaUsuario, mercado: mercadoTexto || null, contexto: contexto || null },
    executor: async () => {
      const searchRes = await tavilySearchClient.searchWeb({
        query: consultaBusqueda,
        maxResults: 6,
        searchDepth: 'advanced',
        includeAnswer: true,
      });
      const fuentes = (searchRes.results || [])
        .filter((r) => isHttpUrl(r.url))
        .map((r) => ({
          titulo: toText(r.title) || r.url,
          url_fuente: r.url.trim(),
          resumen_observado: toText(r.description).slice(0, 1400),
        }));

      let aiRes = { data: null, text: '' };
      if (fuentes.length > 0) {
        aiRes = await aiProvider.generateStructured({
          systemInstruction:
            'Eres el Agente de Investigación de Mercado y Tendencias de Órbita. Responde de forma directa, clara y verídica en español natural usando ÚNICAMENTE lo encontrado en las fuentes observadas (ofertas, precios, promociones, cuotas, disponibilidad), citando qué aparece en cada página y sus enlaces reales. NO uses encabezados con # ni asteriscos ** crudos. Devuelve JSON con: "resumen" (respuesta directa en español natural sin markdown) y "tendencias" (lista de objetos con "titulo", "evidencia" y "url_fuente"). Si las fuentes no alcanzan para responder un dato puntual, indícalo con transparencia.',
          prompt: JSON.stringify({
            pregunta: preguntaUsuario,
            contexto: contexto || null,
            answer_tavily: searchRes.answer || null,
            fuentes_observadas: fuentes,
          }),
        });
      }

      const data = aiRes.data && typeof aiRes.data === 'object' ? aiRes.data : {};
      const tendencias = normalizeTendencias(data.tendencias);
      const resumenIA = firstLongText(data.resumen, data.respuesta, data.conclusion);
      const respuesta =
        resumenIA ||
        (fuentes.length > 0
          ? `Encontré ${fuentes.length} fuentes públicas sobre «${preguntaUsuario}». Revisa cada enlace antes de decidir.`
          : 'No encontré fuentes públicas para esta consulta. Prueba con una formulación más específica.');

      const salida = {
        pregunta: preguntaUsuario,
        consulta_busqueda: consultaBusqueda,
        respuesta,
        interpretacion_ia: { resumen: respuesta, tendencias },
        fuentes_observadas: fuentes,
        sin_fuentes: fuentes.length === 0,
        conversacion_id: conversacionId,
        revision_humana_requerida: true,
      };

      return {
        aiMeta: aiRes,
        ...salida,
        // Con conversación: guarda pregunta y respuesta en mensajes_chat.
        afterExecution: conversacionId
          ? async () => {
              const mensajeUsuario = await agentModel.createChatMessage({
                organizacionId,
                conversacionId,
                rol: 'usuario',
                contenido: preguntaUsuario,
              });
              const mensajeAsistente = await agentModel.createChatMessage({
                organizacionId,
                conversacionId,
                rol: 'asistente',
                contenido: respuesta,
                contextoUtilizado: fuentes.map((f) => ({
                  titulo: f.titulo,
                  url_fuente: f.url_fuente,
                })),
              });
              return {
                ...salida,
                mensaje_usuario_id: mensajeUsuario?.id || null,
                mensaje_asistente_id: mensajeAsistente?.id || null,
              };
            }
          : undefined,
      };
    },
  });
}

module.exports = { execute, toText };
