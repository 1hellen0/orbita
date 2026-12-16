const db = require('../config/db');

async function listGeoQueries(organizacionId) {
  const result = await db.query(
    `SELECT id, organizacion_id, marca_id, creada_por, texto, etiquetas, frecuencia, activa, creada_en
     FROM consultas_geo
     WHERE organizacion_id = $1
     ORDER BY creada_en DESC`,
    [organizacionId]
  );
  return result.rows;
}

async function createGeoQuery({
  organizacionId,
  marcaId = null,
  creadaPor = null,
  texto,
  etiquetas = null,
  frecuencia = 'bajo_demanda',
}) {
  const result = await db.query(
    `INSERT INTO consultas_geo (organizacion_id, marca_id, creada_por, texto, etiquetas, frecuencia)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, organizacion_id, marca_id, creada_por, texto, etiquetas, frecuencia, activa, creada_en`,
    [organizacionId, marcaId, creadaPor, texto.trim(), etiquetas ? JSON.stringify(etiquetas) : null, frecuencia]
  );
  return result.rows[0];
}

async function updateGeoQuery({ organizacionId, id, fields }) {
  const result = await db.query(
    `UPDATE consultas_geo
     SET texto = COALESCE($3, texto),
         marca_id = COALESCE($4, marca_id),
         etiquetas = COALESCE($5, etiquetas),
         frecuencia = COALESCE($6, frecuencia),
         activa = COALESCE($7, activa)
     WHERE organizacion_id = $1 AND id = $2
     RETURNING id, organizacion_id, marca_id, creada_por, texto, etiquetas, frecuencia, activa, creada_en`,
    [
      organizacionId,
      id,
      fields.texto !== undefined ? fields.texto.trim() : null,
      fields.marca_id !== undefined ? fields.marca_id : null,
      fields.etiquetas !== undefined ? JSON.stringify(fields.etiquetas) : null,
      fields.frecuencia !== undefined ? fields.frecuencia : null,
      fields.activa !== undefined ? fields.activa : null,
    ]
  );
  return result.rows[0] || null;
}

async function listExecutions(organizacionId) {
  const result = await db.query(
    `SELECT id, organizacion_id, usuario_id, agente, proveedor, modelo, parametros_json,
            estado, error_saneado, tokens_entrada, tokens_salida, latencia_ms, creada_en
     FROM ejecuciones_ia
     WHERE organizacion_id = $1
     ORDER BY creada_en DESC`,
    [organizacionId]
  );
  return result.rows;
}

async function listResponses(organizacionId) {
  const result = await db.query(
    `SELECT id, organizacion_id, consulta_id, ejecucion_id, respuesta_cruda, metadatos_modelo, creada_en
     FROM respuestas_geo
     WHERE organizacion_id = $1
     ORDER BY creada_en DESC`,
    [organizacionId]
  );
  return result.rows;
}

async function listMentions(organizacionId) {
  const result = await db.query(
    `SELECT m.id, m.organizacion_id, m.respuesta_id, m.es_marca_propia, m.marca_id, m.competidor_id,
            m.prominencia, m.tono, m.fragmento_evidencia, m.confianza, m.creada_en,
            ma.nombre AS marca_nombre, c.nombre AS competidor_nombre
     FROM menciones_geo m
     LEFT JOIN marcas ma ON ma.organizacion_id = m.organizacion_id AND ma.id = m.marca_id
     LEFT JOIN competidores c ON c.organizacion_id = m.organizacion_id AND c.id = m.competidor_id
     WHERE m.organizacion_id = $1
     ORDER BY m.creada_en DESC`,
    [organizacionId]
  );
  return result.rows;
}

async function listSources(organizacionId) {
  const result = await db.query(
    `SELECT id, organizacion_id, respuesta_id, url_fuente, dominio, titulo, sin_fuente, creada_en
     FROM fuentes_citadas_geo
     WHERE organizacion_id = $1
     ORDER BY creada_en DESC`,
    [organizacionId]
  );
  return result.rows;
}

async function deleteGeoQuery(organizacionId, id) {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    await client.query(
      `DELETE FROM menciones_geo
       WHERE organizacion_id = $1
         AND respuesta_id IN (
           SELECT id FROM respuestas_geo
           WHERE organizacion_id = $1 AND consulta_id = $2
         )`,
      [organizacionId, id]
    );
    await client.query(
      `DELETE FROM fuentes_citadas_geo
       WHERE organizacion_id = $1
         AND respuesta_id IN (
           SELECT id FROM respuestas_geo
           WHERE organizacion_id = $1 AND consulta_id = $2
         )`,
      [organizacionId, id]
    );
    await client.query(
      `DELETE FROM respuestas_geo
       WHERE organizacion_id = $1 AND consulta_id = $2`,
      [organizacionId, id]
    );
    const delRes = await client.query(
      `DELETE FROM consultas_geo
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

async function deleteBrandTransaction(organizacionId, id) {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    await client.query(`UPDATE campanas SET marca_id = NULL WHERE organizacion_id = $1 AND marca_id = $2`, [
      organizacionId,
      id,
    ]);
    await client.query(`UPDATE consultas_geo SET marca_id = NULL WHERE organizacion_id = $1 AND marca_id = $2`, [
      organizacionId,
      id,
    ]);
    await client.query(`UPDATE menciones_geo SET marca_id = NULL WHERE organizacion_id = $1 AND marca_id = $2`, [
      organizacionId,
      id,
    ]);
    const delRes = await client.query(
      `DELETE FROM marcas WHERE organizacion_id = $1 AND id = $2 RETURNING id`,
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

async function deleteCompetitorTransaction(organizacionId, id) {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    await client.query(
      `DELETE FROM competidores_busqueda WHERE organizacion_id = $1 AND competidor_id = $2`,
      [organizacionId, id]
    );
    await client.query(
      `UPDATE hallazgos_competencia SET competidor_id = NULL WHERE organizacion_id = $1 AND competidor_id = $2`,
      [organizacionId, id]
    );
    await client.query(
      `UPDATE menciones_geo SET competidor_id = NULL WHERE organizacion_id = $1 AND competidor_id = $2`,
      [organizacionId, id]
    );
    const delRes = await client.query(
      `DELETE FROM competidores WHERE organizacion_id = $1 AND id = $2 RETURNING id`,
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

module.exports = {
  listGeoQueries,
  createGeoQuery,
  updateGeoQuery,
  deleteGeoQuery,
  deleteBrandTransaction,
  deleteCompetitorTransaction,
  listExecutions,
  listResponses,
  listMentions,
  listSources,
};
