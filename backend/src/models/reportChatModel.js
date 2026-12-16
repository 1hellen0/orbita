const db = require('../config/db');

async function listConversations(organizacionId, usuarioId, onlyOwn = false) {
  if (onlyOwn) {
    const result = await db.query(
      `SELECT id, organizacion_id, usuario_id, titulo, creada_en, actualizada_en
       FROM conversaciones
       WHERE organizacion_id = $1 AND usuario_id = $2
       ORDER BY actualizada_en DESC`,
      [organizacionId, usuarioId]
    );
    return result.rows;
  }
  const result = await db.query(
    `SELECT id, organizacion_id, usuario_id, titulo, creada_en, actualizada_en
     FROM conversaciones
     WHERE organizacion_id = $1
     ORDER BY actualizada_en DESC`,
    [organizacionId]
  );
  return result.rows;
}

async function getConversationById(organizacionId, id) {
  const result = await db.query(
    `SELECT id, organizacion_id, usuario_id, titulo, creada_en, actualizada_en
     FROM conversaciones
     WHERE organizacion_id = $1 AND id = $2
     LIMIT 1`,
    [organizacionId, id]
  );
  return result.rows[0] || null;
}

async function createConversation({ organizacionId, usuarioId, titulo = null }) {
  const result = await db.query(
    `INSERT INTO conversaciones (organizacion_id, usuario_id, titulo)
     VALUES ($1, $2, $3)
     RETURNING id, organizacion_id, usuario_id, titulo, creada_en, actualizada_en`,
    [organizacionId, usuarioId, titulo ? titulo.trim() : null]
  );
  return result.rows[0];
}

async function listMessages(organizacionId, conversacionId) {
  const result = await db.query(
    `SELECT id, organizacion_id, conversacion_id, rol, contenido, contexto_utilizado, creado_en
     FROM mensajes_chat
     WHERE organizacion_id = $1 AND conversacion_id = $2
     ORDER BY creado_en ASC`,
    [organizacionId, conversacionId]
  );
  return result.rows;
}

async function listReports(organizacionId) {
  const result = await db.query(
    `SELECT id, organizacion_id, creado_por, campana_id, busqueda_competencia_id,
            conversacion_id, tipo, titulo, ruta_storage, formato, resumen, generado_en
     FROM informes
     WHERE organizacion_id = $1
     ORDER BY generado_en DESC`,
    [organizacionId]
  );
  return result.rows;
}

async function createReport({
  organizacionId,
  creadoPor,
  campanaId = null,
  busquedaCompetenciaId = null,
  conversacionId = null,
  tipo,
  titulo,
  rutaStorage,
  formato = 'pdf',
  resumen = null,
}) {
  const result = await db.query(
    `INSERT INTO informes (
       organizacion_id, creado_por, campana_id, busqueda_competencia_id,
       conversacion_id, tipo, titulo, ruta_storage, formato, resumen
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id, organizacion_id, creado_por, campana_id, busqueda_competencia_id,
               conversacion_id, tipo, titulo, ruta_storage, formato, resumen, generado_en`,
    [
      organizacionId,
      creadoPor,
      campanaId,
      busquedaCompetenciaId,
      conversacionId,
      tipo,
      titulo.trim(),
      rutaStorage.trim(),
      formato,
      resumen,
    ]
  );
  return result.rows[0];
}

async function deleteConversationTransaction(organizacionId, id) {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    await client.query(
      `DELETE FROM informes
       WHERE organizacion_id = $1 AND conversacion_id = $2`,
      [organizacionId, id]
    );
    await client.query(
      `DELETE FROM mensajes_chat
       WHERE organizacion_id = $1 AND conversacion_id = $2`,
      [organizacionId, id]
    );
    const delRes = await client.query(
      `DELETE FROM conversaciones
       WHERE organizacion_id = $1 AND id = $2
       RETURNING id`,
      [organizacionId, id]
    );
    if (!delRes.rows[0]) {
      await client.query('ROLLBACK');
      return null;
    }
    await client.query('COMMIT');
    return delRes.rows[0];
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function deleteReport(organizacionId, id) {
  const result = await db.query(
    `DELETE FROM informes
     WHERE organizacion_id = $1 AND id = $2
     RETURNING id`,
    [organizacionId, id]
  );
  return result.rows[0] || null;
}

module.exports = {
  listConversations,
  getConversationById,
  createConversation,
  listMessages,
  deleteConversationTransaction,
  listReports,
  createReport,
  deleteReport,
};
