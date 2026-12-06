const catalogModel = require('../models/catalogModel');

function notFound(message) {
  const err = new Error(message);
  err.statusCode = 404;
  return err;
}

async function listBrands(organizacionId) {
  return catalogModel.listBrands(organizacionId);
}

async function createBrand({ organizacionId, nombre, dominio, sector }) {
  return catalogModel.createBrand({ organizacionId, nombre, dominio, sector });
}

async function updateBrand({ organizacionId, id, nombre, dominio, sector, activo }) {
  const updated = await catalogModel.updateBrand({
    organizacionId,
    id,
    nombre,
    dominio,
    sector,
    activo,
  });
  if (!updated) {
    throw notFound('Marca no encontrada en esta organización.');
  }
  return updated;
}

async function listCompetitors(organizacionId) {
  return catalogModel.listCompetitors(organizacionId);
}

async function createCompetitor({ organizacionId, nombre, sitio_web, sector }) {
  return catalogModel.createCompetitor({
    organizacionId,
    nombre,
    sitioWeb: sitio_web || null,
    sector: sector || null,
  });
}

async function updateCompetitor({ organizacionId, id, nombre, sitio_web, sector, activo }) {
  const updated = await catalogModel.updateCompetitor({
    organizacionId,
    id,
    nombre,
    sitioWeb: sitio_web,
    sector,
    activo,
  });
  if (!updated) {
    throw notFound('Competidor no encontrado en esta organización.');
  }
  return updated;
}

module.exports = {
  listBrands,
  createBrand,
  updateBrand,
  listCompetitors,
  createCompetitor,
  updateCompetitor,
};
