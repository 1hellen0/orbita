const { runAgent } = require('../ai/agentRunner');
const aiProvider = require('../ai/aiProvider');
const tavilySearchClient = require('../integrations/tavilySearchClient');
const catalogModel = require('../../models/catalogModel');
const agentModel = require('../../models/agentModel');

async function execute({ organizacionId, usuarioId, consulta, sector = null, mercado = null }) {
  return runAgent({
    organizacionId,
    usuarioId,
    agente: 'competitive_intel',
    params: { consulta, sector, mercado },
    executor: async () => {
      const competidores = await catalogModel.listCompetitors(organizacionId);
      const searchQuery = [
        consulta,
        ...competidores.slice(0, 3).map((c) => c.nombre),
      ]
        .filter(Boolean)
        .join(' ');

      const searchRes = await tavilySearchClient.searchWeb({ query: searchQuery, maxResults: 5 });
      const rawResults = (searchRes.results || []).map((r) => ({
        titulo: r.title,
        url_fuente: r.url,
        resumen_observado: r.description,
      }));

      const aiRes = await aiProvider.generateStructured({
        systemInstruction:
          'Eres el Agente de Inteligencia Competitiva de Órbita. Analiza los hallazgos públicos observados sin inventar fuentes. Responde en JSON con { interpretaciones: [{ url_fuente, interpretacion_ia, canal }] }.',
        prompt: JSON.stringify({
          consulta,
          competidores: competidores.map((c) => ({ id: c.id, nombre: c.nombre })),
          resultados_observados: rawResults,
        }),
      });

      const interpMap = new Map(
        (aiRes.data?.interpretaciones || []).map((item) => [item.url_fuente, item])
      );

      return {
        aiMeta: aiRes,
        afterExecution: async () => {
          const busqueda = await agentModel.createCompetitorSearch({
            organizacionId,
            solicitadaPor: usuarioId,
            consulta,
            sector,
            mercado,
            estado: 'completada',
          });

          const hallazgos = [];
          for (const r of rawResults) {
            if (!r.url_fuente) continue;
            const interp = interpMap.get(r.url_fuente);
            const saved = await agentModel.createCompetitorFinding({
              organizacionId,
              busquedaId: busqueda.id,
              titulo: r.titulo || null,
              canal: interp?.canal || 'web',
              resumenObservado: r.resumen_observado || r.titulo || 'Contenido público observado',
              interpretacionIa: interp?.interpretacion_ia || null,
              urlFuente: r.url_fuente,
              publicadaEn: null,
            });
            hallazgos.push(saved);
          }

          return { busqueda, hallazgos, revision_humana_requerida: true };
        },
      };
    },
  });
}

module.exports = { execute };
