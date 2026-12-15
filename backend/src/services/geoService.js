const geoModel = require('../models/geoModel');

function notFound(message) {
  const err = new Error(message);
  err.statusCode = 404;
  return err;
}

async function listQueries(organizacionId) {
  return geoModel.listGeoQueries(organizacionId);
}

async function createQuery({ organizacionId, creadaPor, payload }) {
  return geoModel.createGeoQuery({
    organizacionId,
    marcaId: payload.marca_id || null,
    creadaPor,
    texto: payload.texto,
    etiquetas: payload.etiquetas || null,
    frecuencia: payload.frecuencia || 'bajo_demanda',
  });
}

async function updateQuery({ organizacionId, id, fields }) {
  const updated = await geoModel.updateGeoQuery({ organizacionId, id, fields });
  if (!updated) {
    throw notFound('Consulta GEO no encontrada en esta organización.');
  }
  return updated;
}

async function deleteQuery({ organizacionId, id }) {
  const deleted = await geoModel.deleteGeoQuery(organizacionId, id);
  if (!deleted) {
    throw notFound('Consulta GEO no encontrada en esta organización.');
  }
  return { deleted: true, id: deleted.id };
}

async function deleteBrand({ organizacionId, id }) {
  const deleted = await geoModel.deleteBrandTransaction(organizacionId, id);
  if (!deleted) {
    throw notFound('Marca no encontrada en esta organización.');
  }
  return { deleted: true, id: deleted.id };
}

async function deleteCompetitor({ organizacionId, id }) {
  const deleted = await geoModel.deleteCompetitorTransaction(organizacionId, id);
  if (!deleted) {
    throw notFound('Competidor no encontrado en esta organización.');
  }
  return { deleted: true, id: deleted.id };
}

async function listExecutions(organizacionId) {
  const [ejecuciones, respuestas, menciones, fuentes] = await Promise.all([
    geoModel.listExecutions(organizacionId),
    geoModel.listResponses(organizacionId),
    geoModel.listMentions(organizacionId),
    geoModel.listSources(organizacionId),
  ]);

  const mencionesByResp = new Map();
  for (const m of menciones) {
    if (!mencionesByResp.has(m.respuesta_id)) mencionesByResp.set(m.respuesta_id, []);
    mencionesByResp.get(m.respuesta_id).push(m);
  }

  const fuentesByResp = new Map();
  for (const f of fuentes) {
    if (!fuentesByResp.has(f.respuesta_id)) fuentesByResp.set(f.respuesta_id, []);
    fuentesByResp.get(f.respuesta_id).push(f);
  }

  const respByExec = new Map();
  for (const r of respuestas) {
    if (!respByExec.has(r.ejecucion_id)) respByExec.set(r.ejecucion_id, []);
    respByExec.get(r.ejecucion_id).push({
      ...r,
      menciones: mencionesByResp.get(r.id) || [],
      fuentes: fuentesByResp.get(r.id) || [],
    });
  }

  return ejecuciones.map((e) => ({
    ...e,
    respuestas: respByExec.get(e.id) || [],
  }));
}

async function getEchoMap(organizacionId) {
  const [consultas, respuestas, menciones, fuentes] = await Promise.all([
    geoModel.listGeoQueries(organizacionId),
    geoModel.listResponses(organizacionId),
    geoModel.listMentions(organizacionId),
    geoModel.listSources(organizacionId),
  ]);

  const nodeMap = new Map();
  const edges = [];

  const addNode = (id, type, label, meta = {}) => {
    if (!nodeMap.has(id)) {
      nodeMap.set(id, { id, type, label, meta });
    }
  };

  for (const q of consultas) {
    addNode(`consulta:${q.id}`, 'consulta', q.texto, {
      frecuencia: q.frecuencia,
      activa: q.activa,
    });
  }

  for (const r of respuestas) {
    const respNodeId = `respuesta:${r.id}`;
    addNode(respNodeId, 'respuesta', `Respuesta ${r.id.slice(0, 8)}`, {
      ejecucion_id: r.ejecucion_id,
      creada_en: r.creada_en,
    });
    edges.push({
      from: `consulta:${r.consulta_id}`,
      to: respNodeId,
      relation: 'genero_respuesta',
    });
  }

  let ownBrandMentions = 0;
  let competitorMentions = 0;

  for (const m of menciones) {
    const entityId = m.es_marca_propia
      ? `marca:${m.marca_id || m.id}`
      : `competidor:${m.competidor_id || m.id}`;
    const entityType = m.es_marca_propia ? 'marca' : 'competidor';
    const entityLabel = m.es_marca_propia
      ? m.marca_nombre || 'Marca propia'
      : m.competidor_nombre || 'Competidor';

    if (m.es_marca_propia) ownBrandMentions += 1;
    else competitorMentions += 1;

    addNode(entityId, entityType, entityLabel, {
      prominencia: m.prominencia,
      tono: m.tono,
    });

    edges.push({
      from: `respuesta:${m.respuesta_id}`,
      to: entityId,
      relation: 'menciona',
      meta: {
        prominencia: m.prominencia,
        tono: m.tono,
        confianza: m.confianza,
      },
    });
  }

  let withoutSourceCount = 0;

  for (const f of fuentes) {
    if (f.sin_fuente || !f.url_fuente) {
      withoutSourceCount += 1;
      const noSourceId = `sin_fuente:${f.respuesta_id}`;
      addNode(noSourceId, 'sin_fuente', 'Sin fuente citada', { sin_fuente: true });
      edges.push({
        from: `respuesta:${f.respuesta_id}`,
        to: noSourceId,
        relation: 'sin_fuente',
      });
    } else {
      const sourceId = `fuente:${f.id}`;
      addNode(sourceId, 'fuente', f.titulo || f.dominio || f.url_fuente, {
        url_fuente: f.url_fuente,
        dominio: f.dominio,
      });
      edges.push({
        from: `respuesta:${f.respuesta_id}`,
        to: sourceId,
        relation: 'cita_fuente',
      });
    }
  }

  return {
    nodes: Array.from(nodeMap.values()),
    edges,
    summary: {
      total_consultas: consultas.length,
      total_respuestas: respuestas.length,
      menciones_marca_propia: ownBrandMentions,
      menciones_competidores: competitorMentions,
      fuentes_citadas: fuentes.length - withoutSourceCount,
      respuestas_sin_fuente: withoutSourceCount,
    },
  };
}

module.exports = {
  listQueries,
  createQuery,
  updateQuery,
  deleteQuery,
  deleteBrand,
  deleteCompetitor,
  listExecutions,
  getEchoMap,
};
