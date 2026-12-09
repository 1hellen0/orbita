const db = require('../config/db');

async function findUserByEmail(correo, client = db) {
  const result = await client.query(
    `SELECT id, nombre, correo, password_hash, activo, creado_en, actualizado_en
     FROM usuarios
     WHERE LOWER(correo) = LOWER($1)
     LIMIT 1`,
    [correo.trim()]
  );
  return result.rows[0] || null;
}

async function findUserById(id, client = db) {
  const result = await client.query(
    `SELECT id, nombre, correo, activo, creado_en, actualizado_en
     FROM usuarios
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return result.rows[0] || null;
}

async function createUser({ nombre, correo, passwordHash }, client = db) {
  const result = await client.query(
    `INSERT INTO usuarios (nombre, correo, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, nombre, correo, activo, creado_en, actualizado_en`,
    [nombre.trim(), correo.trim().toLowerCase(), passwordHash]
  );
  return result.rows[0];
}

async function createOrganization({ nombre, sector = null, pais = null }, client = db) {
  const result = await client.query(
    `INSERT INTO organizaciones (nombre, sector, pais)
     VALUES ($1, $2, $3)
     RETURNING id, nombre, sector, pais, zona_horaria, creada_en`,
    [nombre.trim(), sector, pais]
  );
  return result.rows[0];
}

async function createMembership({ organizacionId, usuarioId, rol = 'administrador' }, client = db) {
  const result = await client.query(
    `INSERT INTO miembros_organizacion (organizacion_id, usuario_id, rol, activo)
     VALUES ($1, $2, $3, true)
     RETURNING id, organizacion_id, usuario_id, rol, activo, agregado_en`,
    [organizacionId, usuarioId, rol]
  );
  return result.rows[0];
}

async function findActiveMembershipsByUser(usuarioId, client = db) {
  const result = await client.query(
    `SELECT m.id, m.organizacion_id, m.usuario_id, m.rol, m.activo, m.agregado_en,
            o.nombre AS organizacion_nombre, o.sector, o.pais
     FROM miembros_organizacion m
     JOIN organizaciones o ON o.id = m.organizacion_id
     WHERE m.usuario_id = $1 AND m.activo = true
     ORDER BY m.agregado_en ASC`,
    [usuarioId]
  );
  return result.rows;
}

async function recordDocumentAcceptance(
  { usuarioId, organizacionId = null, tipoDocumento, versionDocumento },
  client = db
) {
  const result = await client.query(
    `INSERT INTO aceptaciones_documentos (usuario_id, organizacion_id, tipo_documento, version_documento)
     VALUES ($1, $2, $3, $4)
     RETURNING id, usuario_id, organizacion_id, tipo_documento, version_documento, aceptado_en`,
    [usuarioId, organizacionId, tipoDocumento, versionDocumento]
  );
  return result.rows[0];
}

async function recordAuditEvent(
  { organizacionId, usuarioId = null, accion, entidad, entidadId = null, resultado },
  client = db
) {
  const result = await client.query(
    `INSERT INTO eventos_auditoria (organizacion_id, usuario_id, accion, entidad, entidad_id, resultado)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, organizacion_id, usuario_id, accion, entidad, entidad_id, resultado, creado_en`,
    [organizacionId, usuarioId, accion, entidad, entidadId, resultado]
  );
  return result.rows[0];
}

async function revokeToken({ tokenHash, usuarioId, expiresAt }, client = db) {
  const result = await client.query(
    `INSERT INTO tokens_revocados (token_hash, usuario_id, expires_at)
     VALUES ($1, $2, $3)
     ON CONFLICT (token_hash) DO NOTHING
     RETURNING id, token_hash, usuario_id, expires_at, created_at`,
    [tokenHash, usuarioId, expiresAt]
  );
  return result.rows[0] || null;
}

async function isTokenRevoked(tokenHash, client = db) {
  const result = await client.query(
    `SELECT 1
     FROM tokens_revocados
     WHERE token_hash = $1 AND expires_at > now()
     LIMIT 1`,
    [tokenHash]
  );
  return Boolean(result && result.rows && result.rows.length > 0);
}

module.exports = {
  findUserByEmail,
  findUserById,
  createUser,
  createOrganization,
  createMembership,
  findActiveMembershipsByUser,
  recordDocumentAcceptance,
  recordAuditEvent,
  revokeToken,
  isTokenRevoked,
};
