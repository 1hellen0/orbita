const db = require('../config/db');

async function findUserWithPasswordById(usuarioId, client = db) {
  const result = await client.query(
    `SELECT id, nombre, correo, password_hash, activo
     FROM usuarios
     WHERE id = $1
     LIMIT 1`,
    [usuarioId]
  );
  return result.rows[0] || null;
}

async function createDeletionRequest(
  { usuarioId, organizacionId = null, tipo = 'eliminacion', estado = 'completada', motivo = null, observacion = null },
  client = db
) {
  const isCompleted = estado === 'completada';
  const result = await client.query(
    `INSERT INTO solicitudes_eliminacion (usuario_id, organizacion_id, tipo, estado, motivo, procesada_en, observacion)
     VALUES ($1, $2, $3, $4, $5, CASE WHEN $7::boolean THEN now() ELSE NULL END, $6)
     RETURNING id, usuario_id, organizacion_id, tipo, estado, motivo, solicitada_en, procesada_en, observacion`,
    [usuarioId, organizacionId, tipo, estado, motivo, observacion, isCompleted]
  );
  return result.rows[0];
}

async function anonymizeAndDeactivateUser(usuarioId, client = db) {
  const anonEmail = `anon_${usuarioId}@anonimizado.orbita.invalid`;
  const result = await client.query(
    `UPDATE usuarios
     SET nombre = 'Usuario anonimizado',
         correo = $2,
         activo = false,
         actualizado_en = now()
     WHERE id = $1
     RETURNING id, nombre, correo, activo, actualizado_en`,
    [usuarioId, anonEmail]
  );
  return result.rows[0] || null;
}

async function deactivateUserMemberships(usuarioId, client = db) {
  const result = await client.query(
    `UPDATE miembros_organizacion
     SET activo = false
     WHERE usuario_id = $1
     RETURNING id, organizacion_id, activo`,
    [usuarioId]
  );
  return result.rows;
}

async function listAuditLogsByOrganization(
  { organizacionId, limit = 20, offset = 0 },
  client = db
) {
  const result = await client.query(
    `SELECT id, organizacion_id, usuario_id, accion, entidad, entidad_id, resultado, creado_en
     FROM eventos_auditoria
     WHERE organizacion_id = $1
     ORDER BY creado_en DESC
     LIMIT $2 OFFSET $3`,
    [organizacionId, limit, offset]
  );
  const countResult = await client.query(
    `SELECT COUNT(*)::int AS total
     FROM eventos_auditoria
     WHERE organizacion_id = $1`,
    [organizacionId]
  );
  return {
    items: result.rows,
    total: countResult.rows[0] ? countResult.rows[0].total : 0,
    limit,
    offset,
  };
}

module.exports = {
  findUserWithPasswordById,
  createDeletionRequest,
  anonymizeAndDeactivateUser,
  deactivateUserMemberships,
  listAuditLogsByOrganization,
};
