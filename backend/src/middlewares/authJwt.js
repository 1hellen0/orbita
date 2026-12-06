const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

function authJwt(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Token de autenticación requerido.',
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      error: 'Token de autenticación requerido.',
    });
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    req.user = payload;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: 'La sesión ha expirado. Inicia sesión nuevamente.',
      });
    }
    return res.status(401).json({
      error: 'Token de autenticación inválido.',
    });
  }
}

module.exports = { authJwt };
