const { runAgent } = require('../ai/agentRunner');
const aiProvider = require('../ai/aiProvider');
const agentModel = require('../../models/agentModel');
const catalogModel = require('../../models/catalogModel');

const VALID_PROMINENCE = ['recomendada', 'comparada', 'secundaria', 'ausente'];
const VALID_TONE = ['positivo', 'neutral', 'negativo', 'mixto'];

async function execute({ organizacionId, usuarioId, respuestaId }) {
  return runAgent({
    organizacionId,
    usuarioId,
    agente: 'mentions_evidence',
    params: { respuestaId },
    executor: async () => {
      const respuesta = await agentModel.getGeoResponseById(organizacionId, respuestaId);
      if (!respuesta) {
        const err = new Error('Respuesta GEO no encontrada en esta organización.');
        err.statusCode = 404;
        throw err;
      }

      const [marcas, competidores] = await Promise.all([
        catalogModel.listBrands(organizacionId),
        catalogModel.listCompetitors(organizacionId),
      ]);

      const aiRes = await aiProvider.generateStructured({
        systemInstruction:
          'Eres el Analista de Menciones y Evidencias de Órbita. Analiza la respuesta cruda sin inventar citas. Devuelve JSON con { menciones: [{ es_marca_propia, marca_id, competidor_id, prominencia, tono, fragmento_evidencia, confianza }], fuentes: [{ url_fuente, dominio, titulo }] }.',
        prompt: JSON.stringify({
          respuesta_cruda: respuesta.respuesta_cruda,
          marcas: marcas.map((m) => ({ id: m.id, nombre: m.nombre, dominio: m.dominio })),
          competidores: competidores.map((c) => ({ id: c.id, nombre: c.nombre, sitio_web: c.sitio_web })),
        }),
      });

      const parsed = aiRes.data || {};
      const rawMentions = Array.isArray(parsed.menciones) ? parsed.menciones : [];
      const rawSources = Array.isArray(parsed.fuentes) ? parsed.fuentes : [];

      return {
        aiMeta: aiRes,
        afterExecution: async () => {
          const menciones = [];
          for (const m of rawMentions) {
            const prominencia = VALID_PROMINENCE.includes(m.prominencia) ? m.prominencia : 'secundaria';
            const tono = VALID_TONE.includes(m.tono) ? m.tono : 'neutral';
            const saved = await agentModel.createGeoMention({
              organizacionId,
              respuestaId: respuesta.id,
              esMarcaPropia: Boolean(m.es_marca_propia),
              marcaId: m.es_marca_propia ? m.marca_id || null : null,
              competidorId: !m.es_marca_propia ? m.competidor_id || null : null,
              prominencia,
              tono,
              fragmentoEvidencia: m.fragmento_evidencia || null,
              confianza: m.confianza ?? null,
            });
            menciones.push(saved);
          }

          const fuentes = [];
          const validSources = rawSources.filter((s) => s && s.url_fuente);
          if (validSources.length === 0) {
            const noSource = await agentModel.createGeoSource({
              organizacionId,
              respuestaId: respuesta.id,
              urlFuente: null,
              dominio: null,
              titulo: null,
              sinFuente: true,
            });
            fuentes.push(noSource);
          } else {
            for (const s of validSources) {
              const saved = await agentModel.createGeoSource({
                organizacionId,
                respuestaId: respuesta.id,
                urlFuente: s.url_fuente,
                dominio: s.dominio || null,
                titulo: s.titulo || null,
                sinFuente: false,
              });
              fuentes.push(saved);
            }
          }

          return { respuesta_id: respuesta.id, menciones, fuentes };
        },
      };
    },
  });
}

module.exports = { execute };
