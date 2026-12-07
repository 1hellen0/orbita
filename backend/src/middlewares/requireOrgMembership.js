const db = require('../config/db');
const { isValidUuid } = require('./validateRequest');

async function requireOrgMembership(req, res, next) {
  try {
    const usuarioId = req.user && req.user.sub;
    const organizacionId =
      (req.params && req.params.organizacionId) ||
      (req.body && req.body.organizacion_id) ||
      (req.query && req.query.organizacion_id) ||
      (req.user && req.user.organizacion_id);

    if (!usuarioId || !organizacionId || !isValidUuid(organizacionId)) {
      return res.status(403).json({
        error: 'Acceso denegado: organización no autorizada o inválida.',
      });
    }

    const result = await db.query(
      `SELECT id, organizacion_id, usuario_id, rol, activo
       FROM miembros_organizacion
       WHERE usuario_id = $1 AND organizacion_id = $2 AND activo = true
       LIMIT 1`,
      [usuarioId, organizacionId]
    );

    if (!result.rows || result.rows.length === 0) {
      return res.status(403).json({
        error: 'Acceso denegado: no perteneces activamente a esta organización.',
      });
    }

    req.membership = result.rows[0];
    if (req.user && req.membership.rol) {
      req.user.rol = req.membership.rol;
    }
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireOrgMembership };
