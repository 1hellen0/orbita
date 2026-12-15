const db = require('../config/db');

async function getBrandBook(organizacionId) {
  const res = await db.query(
    `SELECT id, nombre, libro_marca_json
     FROM organizaciones
     WHERE id = $1`,
    [organizacionId]
  );
  return res.rows[0] || null;
}

async function updateBrandBook(organizacionId, libroMarca) {
  const res = await db.query(
    `UPDATE organizaciones
     SET libro_marca_json = $2::jsonb
     WHERE id = $1
     RETURNING id, nombre, libro_marca_json`,
    [organizacionId, JSON.stringify(libroMarca)]
  );
  return res.rows[0] || null;
}

async function listMembers(organizacionId) {
  const res = await db.query(
    `SELECT m.usuario_id, u.nombre, u.correo, m.rol, m.activo, u.creado_en
     FROM miembros_organizacion m
     JOIN usuarios u ON u.id = m.usuario_id
     WHERE m.organizacion_id = $1
     ORDER BY u.creado_en ASC, u.nombre ASC`,
    [organizacionId]
  );
  return res.rows;
}

async function createMemberTransaction({
  organizacionId,
  actorUserId,
  nombre,
  correo,
  passwordHash,
  rol,
}) {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const existingUserRes = await client.query(
      `SELECT id, nombre, correo, creado_en
       FROM usuarios
       WHERE LOWER(correo) = LOWER($1)
       LIMIT 1`,
      [correo]
    );

    let usuario = existingUserRes.rows[0] || null;

    if (usuario) {
      const existingMemberRes = await client.query(
        `SELECT id
         FROM miembros_organizacion
         WHERE organizacion_id = $1 AND usuario_id = $2
         LIMIT 1`,
        [organizacionId, usuario.id]
      );
      if (existingMemberRes.rows.length > 0) {
        const err = new Error('Este correo ya pertenece a la organización.');
        err.statusCode = 409;
        throw err;
      }
    } else {
      const insertUserRes = await client.query(
        `INSERT INTO usuarios (nombre, correo, password_hash, activo)
         VALUES ($1, $2, $3, true)
         RETURNING id, nombre, correo, creado_en`,
        [nombre, correo.toLowerCase(), passwordHash]
      );
      usuario = insertUserRes.rows[0];
    }

    const insertMemberRes = await client.query(
      `INSERT INTO miembros_organizacion (organizacion_id, usuario_id, rol, activo)
       VALUES ($1, $2, $3::rol_organizacion, true)
       RETURNING usuario_id, rol, activo`,
      [organizacionId, usuario.id, rol]
    );

    await client.query(
      `INSERT INTO eventos_auditoria (organizacion_id, usuario_id, accion, entidad, entidad_id, resultado)
       VALUES ($1, $2, 'miembro_creado', 'miembros_organizacion', $3, 'ok')`,
      [organizacionId, actorUserId, usuario.id]
    );

    await client.query('COMMIT');

    const memberRow = insertMemberRes.rows[0];
    return {
      usuario_id: memberRow.usuario_id,
      nombre: usuario.nombre,
      correo: usuario.correo,
      rol: memberRow.rol,
      activo: memberRow.activo,
      creado_en: usuario.creado_en,
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function updateMember({ organizacionId, actorUserId, targetUserId, rol = null, activo = null }) {
  const res = await db.query(
    `UPDATE miembros_organizacion
     SET rol = COALESCE($3::rol_organizacion, rol),
         activo = COALESCE($4::boolean, activo)
     WHERE organizacion_id = $1 AND usuario_id = $2
     RETURNING usuario_id, rol, activo`,
    [organizacionId, targetUserId, rol, typeof activo === 'boolean' ? activo : null]
  );

  if (!res.rows[0]) return null;

  await db.query(
    `INSERT INTO eventos_auditoria (organizacion_id, usuario_id, accion, entidad, entidad_id, resultado)
     VALUES ($1, $2, 'miembro_actualizado', 'miembros_organizacion', $3, 'ok')`,
    [organizacionId, actorUserId, targetUserId]
  );

  const detailRes = await db.query(
    `SELECT m.usuario_id, u.nombre, u.correo, m.rol, m.activo, u.creado_en
     FROM miembros_organizacion m
     JOIN usuarios u ON u.id = m.usuario_id
     WHERE m.organizacion_id = $1 AND m.usuario_id = $2
     LIMIT 1`,
    [organizacionId, targetUserId]
  );

  return detailRes.rows[0] || res.rows[0];
}

async function deleteMember({ organizacionId, actorUserId, targetUserId }) {
  const res = await db.query(
    `DELETE FROM miembros_organizacion
     WHERE organizacion_id = $1 AND usuario_id = $2
     RETURNING usuario_id`,
    [organizacionId, targetUserId]
  );

  if (!res.rows[0]) return null;

  await db.query(
    `INSERT INTO eventos_auditoria (organizacion_id, usuario_id, accion, entidad, entidad_id, resultado)
     VALUES ($1, $2, 'miembro_eliminado', 'miembros_organizacion', $3, 'ok')`,
    [organizacionId, actorUserId, targetUserId]
  );

  return res.rows[0];
}

module.exports = {
  getBrandBook,
  updateBrandBook,
  listMembers,
  createMemberTransaction,
  updateMember,
  deleteMember,
};
