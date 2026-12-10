const db = require('../config/db');

async function createAiExecution({
  organizacionId,
  usuarioId = null,
  agente,
  proveedor,
  modelo,
  parametrosJson = null,
  estado = 'pendiente',
  errorSaneado = null,
  tokensEntrada = null,
  tokensSalida = null,
  latenciaMs = null,
  resultadoJson = null,
}) {
  const result = await db.query(
    `INSERT INTO ejecuciones_ia (
       organizacion_id, usuario_id, agente, proveedor, modelo, parametros_json,
       estado, error_saneado, tokens_entrada, tokens_salida, latencia_ms, resultado_json
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)
     RETURNING id, organizacion_id, usuario_id, agente, proveedor, modelo, parametros_json,
               estado, error_saneado, tokens_entrada, tokens_salida, latencia_ms, resultado_json, creada_en`,
    [
      organizacionId,
      usuarioId,
      agente,
      proveedor,
      modelo,
      parametrosJson ? JSON.stringify(parametrosJson) : null,
      estado,
      errorSaneado,
      tokensEntrada,
      tokensSalida,
      latenciaMs,
      resultadoJson ? JSON.stringify(resultadoJson) : null,
    ]
  );
  return result.rows[0];
}

async function updateAiExecutionResult(executionId, resultadoJson) {
  await db.query(
    `UPDATE ejecuciones_ia SET resultado_json = $2::jsonb WHERE id = $1`,
    [executionId, resultadoJson ? JSON.stringify(resultadoJson) : null]
  );
}

async function listAiExecutions(organizacionId, limit = 50) {
  const result = await db.query(
    `SELECT id, organizacion_id, usuario_id, agente, proveedor, modelo, parametros_json,
            estado, error_saneado, tokens_entrada, tokens_salida, latencia_ms, resultado_json, creada_en
     FROM ejecuciones_ia
     WHERE organizacion_id = $1
     ORDER BY creada_en DESC
     LIMIT $2`,
    [organizacionId, limit]
  );
  return result.rows;
}

async function getGeoQueryById(organizacionId, queryId) {
  const result = await db.query(
    `SELECT id, organizacion_id, marca_id, creada_por, texto, etiquetas, frecuencia, activa, creada_en
     FROM consultas_geo
     WHERE organizacion_id = $1 AND id = $2
     LIMIT 1`,
    [organizacionId, queryId]
  );
  return result.rows[0] || null;
}

async function createGeoResponse({
  organizacionId,
  consultaId,
  ejecucionId,
  respuestaCruda,
  metadatosModelo = null,
}) {
  const result = await db.query(
    `INSERT INTO respuestas_geo (organizacion_id, consulta_id, ejecucion_id, respuesta_cruda, metadatos_modelo)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, organizacion_id, consulta_id, ejecucion_id, respuesta_cruda, metadatos_modelo, creada_en`,
    [
      organizacionId,
      consultaId,
      ejecucionId,
      respuestaCruda,
      metadatosModelo ? JSON.stringify(metadatosModelo) : null,
    ]
  );
  return result.rows[0];
}

async function getGeoResponseById(organizacionId, respuestaId) {
  const result = await db.query(
    `SELECT id, organizacion_id, consulta_id, ejecucion_id, respuesta_cruda, metadatos_modelo, creada_en
     FROM respuestas_geo
     WHERE organizacion_id = $1 AND id = $2
     LIMIT 1`,
    [organizacionId, respuestaId]
  );
  return result.rows[0] || null;
}

async function createGeoMention({
  organizacionId,
  respuestaId,
  esMarcaPropia = false,
  marcaId = null,
  competidorId = null,
  prominencia,
  tono,
  fragmentoEvidencia = null,
  confianza = null,
}) {
  const result = await db.query(
    `INSERT INTO menciones_geo (
       organizacion_id, respuesta_id, es_marca_propia, marca_id, competidor_id,
       prominencia, tono, fragmento_evidencia, confianza
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id, organizacion_id, respuesta_id, es_marca_propia, marca_id, competidor_id,
               prominencia, tono, fragmento_evidencia, confianza, creada_en`,
    [
      organizacionId,
      respuestaId,
      esMarcaPropia,
      marcaId,
      competidorId,
      prominencia,
      tono,
      fragmentoEvidencia,
      confianza,
    ]
  );
  return result.rows[0];
}

async function createGeoSource({
  organizacionId,
  respuestaId,
  urlFuente = null,
  dominio = null,
  titulo = null,
  sinFuente = false,
}) {
  const result = await db.query(
    `INSERT INTO fuentes_citadas_geo (organizacion_id, respuesta_id, url_fuente, dominio, titulo, sin_fuente)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, organizacion_id, respuesta_id, url_fuente, dominio, titulo, sin_fuente, creada_en`,
    [organizacionId, respuestaId, urlFuente, dominio, titulo, sinFuente]
  );
  return result.rows[0];
}

async function createCompetitorSearch({
  organizacionId,
  solicitadaPor = null,
  consulta,
  sector = null,
  mercado = null,
  estado = 'completada',
}) {
  const result = await db.query(
    `INSERT INTO busquedas_competencia (organizacion_id, solicitada_por, consulta, sector, mercado, estado, ultima_busqueda_en)
     VALUES ($1, $2, $3, $4, $5, $6, now())
     RETURNING id, organizacion_id, solicitada_por, consulta, sector, mercado, estado, ultima_busqueda_en, creada_en`,
    [organizacionId, solicitadaPor, consulta, sector, mercado, estado]
  );
  return result.rows[0];
}

async function createCompetitorFinding({
  organizacionId,
  busquedaId,
  competidorId = null,
  titulo = null,
  canal = null,
  resumenObservado,
  interpretacionIa = null,
  urlFuente,
  publicadaEn = null,
}) {
  const result = await db.query(
    `INSERT INTO hallazgos_competencia (
       organizacion_id, busqueda_id, competidor_id, titulo, canal,
       resumen_observado, interpretacion_ia, url_fuente, publicada_en
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id, organizacion_id, busqueda_id, competidor_id, titulo, canal,
               resumen_observado, interpretacion_ia, url_fuente, publicada_en, consultada_en`,
    [
      organizacionId,
      busquedaId,
      competidorId,
      titulo,
      canal,
      resumenObservado,
      interpretacionIa,
      urlFuente,
      publicadaEn,
    ]
  );
  return result.rows[0];
}

async function listRecentFindings(organizacionId, limit = 10) {
  const result = await db.query(
    `SELECT id, titulo, canal, resumen_observado, interpretacion_ia, url_fuente, consultada_en
     FROM hallazgos_competencia
     WHERE organizacion_id = $1
     ORDER BY consultada_en DESC
     LIMIT $2`,
    [organizacionId, limit]
  );
  return result.rows;
}

async function createChatMessage({
  organizacionId,
  conversacionId,
  rol,
  contenido,
  contextoUtilizado = null,
}) {
  const result = await db.query(
    `INSERT INTO mensajes_chat (organizacion_id, conversacion_id, rol, contenido, contexto_utilizado)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, organizacion_id, conversacion_id, rol, contenido, contexto_utilizado, creado_en`,
    [
      organizacionId,
      conversacionId,
      rol,
      contenido,
      contextoUtilizado ? JSON.stringify(contextoUtilizado) : null,
    ]
  );
  return result.rows[0];
}

async function createCampaignAnalysis({
  organizacionId,
  campanaId,
  tipo,
  resumen,
  recomendaciones = null,
  creadoPor = null,
}) {
  const result = await db.query(
    `INSERT INTO analisis_campana (organizacion_id, campana_id, tipo, resumen, recomendaciones, creado_por)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, organizacion_id, campana_id, tipo, resumen, recomendaciones, creado_por, creado_en`,
    [
      organizacionId,
      campanaId,
      tipo,
      resumen,
      recomendaciones ? JSON.stringify(recomendaciones) : null,
      creadoPor,
    ]
  );
  return result.rows[0];
}

module.exports = {
  createAiExecution,
  updateAiExecutionResult,
  listAiExecutions,
  getGeoQueryById,
  createGeoResponse,
  getGeoResponseById,
  createGeoMention,
  createGeoSource,
  createCompetitorSearch,
  createCompetitorFinding,
  listRecentFindings,
  createChatMessage,
  createCampaignAnalysis,
};
