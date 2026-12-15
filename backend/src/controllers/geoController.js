const geoService = require('../services/geoService');

function orgId(req) {
  return (req.membership && req.membership.organizacion_id) || req.user.organizacion_id;
}

async function listQueries(req, res, next) {
  try {
    const items = await geoService.listQueries(orgId(req));
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function createQuery(req, res, next) {
  try {
    const item = await geoService.createQuery({
      organizacionId: orgId(req),
      creadaPor: req.user.sub,
      payload: req.body,
    });
    return res.status(201).json(item);
  } catch (err) {
    return next(err);
  }
}

async function updateQuery(req, res, next) {
  try {
    const item = await geoService.updateQuery({
      organizacionId: orgId(req),
      id: req.params.id,
      fields: req.body,
    });
    return res.status(200).json(item);
  } catch (err) {
    return next(err);
  }
}

async function listExecutions(req, res, next) {
  try {
    const items = await geoService.listExecutions(orgId(req));
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function getEchoMap(req, res, next) {
  try {
    const map = await geoService.getEchoMap(orgId(req));
    return res.status(200).json(map);
  } catch (err) {
    return next(err);
  }
}

async function deleteQuery(req, res, next) {
  try {
    const result = await geoService.deleteQuery({
      organizacionId: orgId(req),
      id: req.params.id,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function deleteBrand(req, res, next) {
  try {
    const result = await geoService.deleteBrand({
      organizacionId: orgId(req),
      id: req.params.id,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function deleteCompetitor(req, res, next) {
  try {
    const result = await geoService.deleteCompetitor({
      organizacionId: orgId(req),
      id: req.params.id,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listQueries,
  createQuery,
  updateQuery,
  deleteQuery,
  deleteBrand,
  deleteCompetitor,
  listExecutions,
  getEchoMap,
};
