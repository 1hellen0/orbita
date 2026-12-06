const governanceService = require('../services/governanceService');

function getLegal(req, res) {
  return res.status(200).json(governanceService.getLegalDocuments());
}

async function requestDeletion(req, res, next) {
  try {
    const result = await governanceService.requestDeletion({
      usuarioId: req.user.sub,
      organizacionId: req.user.organizacion_id || null,
      password: req.body.password,
      motivo: req.body.motivo || null,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function getAuditLogs(req, res, next) {
  try {
    const organizacionId =
      (req.membership && req.membership.organizacion_id) || req.user.organizacion_id;
    const result = await governanceService.getAuditLogs({
      organizacionId,
      limit: req.query.limit,
      offset: req.query.offset,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

module.exports = { getLegal, requestDeletion, getAuditLogs };
