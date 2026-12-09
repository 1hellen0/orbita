const catalogService = require('../services/catalogService');

function orgId(req) {
  return (req.membership && req.membership.organizacion_id) || req.user.organizacion_id;
}

async function listBrands(req, res, next) {
  try {
    const items = await catalogService.listBrands(orgId(req));
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function createBrand(req, res, next) {
  try {
    const brand = await catalogService.createBrand({
      organizacionId: orgId(req),
      ...req.body,
    });
    return res.status(201).json(brand);
  } catch (err) {
    return next(err);
  }
}

async function updateBrand(req, res, next) {
  try {
    const brand = await catalogService.updateBrand({
      organizacionId: orgId(req),
      id: req.params.id,
      ...req.body,
    });
    return res.status(200).json(brand);
  } catch (err) {
    return next(err);
  }
}

async function listCompetitors(req, res, next) {
  try {
    const items = await catalogService.listCompetitors(orgId(req));
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function createCompetitor(req, res, next) {
  try {
    const competitor = await catalogService.createCompetitor({
      organizacionId: orgId(req),
      ...req.body,
    });
    return res.status(201).json(competitor);
  } catch (err) {
    return next(err);
  }
}

async function updateCompetitor(req, res, next) {
  try {
    const competitor = await catalogService.updateCompetitor({
      organizacionId: orgId(req),
      id: req.params.id,
      ...req.body,
    });
    return res.status(200).json(competitor);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listBrands,
  createBrand,
  updateBrand,
  listCompetitors,
  createCompetitor,
  updateCompetitor,
};
