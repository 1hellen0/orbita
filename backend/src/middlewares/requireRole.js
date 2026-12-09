const VALID_ROLES = ['administrador', 'analista', 'cliente', 'auditor'];

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    const userRole = req.user && req.user.rol;
    if (!userRole || !VALID_ROLES.includes(userRole) || !allowedRoles.includes(userRole)) {
      return res.status(403).json({
        error: 'No tienes permisos suficientes para realizar esta acción.',
      });
    }
    return next();
  };
}

module.exports = { requireRole, VALID_ROLES };
