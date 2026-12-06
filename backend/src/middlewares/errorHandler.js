const { env } = require('../config/env');

function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || err.status || 500;
  const isServerError = statusCode >= 500;

  if (!env.isTest) {
    // Log saneado sin imprimir cuerpo de solicitud ni credenciales
    console.error(`[${statusCode}] ${req.method} ${req.originalUrl}: ${err.message}`);
  }

  const response = {
    error: isServerError
      ? 'Error interno del servidor.'
      : err.message || 'Solicitud inválida.',
  };

  if (err.details && !isServerError) {
    response.details = err.details;
  }

  return res.status(statusCode).json(response);
}

module.exports = { errorHandler };
