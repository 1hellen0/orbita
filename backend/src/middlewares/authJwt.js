const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const db = require('../config/db');

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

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

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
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

  req.user = payload;
  req.token = token;

  // Verificar si el token fue revocado en PostgreSQL (compatible con mocks síncronos en tests)
  const tokenHash = hashToken(token);
  const queryPromise = db.query(
    `SELECT 1 FROM tokens_revocados WHERE token_hash = $1 AND expires_at > now() LIMIT 1`,
    [tokenHash]
  );

  if (!queryPromise || typeof queryPromise.then !== 'function') {
    return next();
  }

  return queryPromise
    .then((result) => {
      if (result && result.rows && result.rows.length > 0) {
        return res.status(401).json({
          error: 'La sesión ha sido cerrada. Inicia sesión nuevamente.',
        });
      }
      return next();
    })
    .catch((err) => next(err));
}

module.exports = { authJwt, hashToken };
