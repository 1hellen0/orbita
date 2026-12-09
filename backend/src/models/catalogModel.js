const db = require('../config/db');

async function listBrands(organizacionId) {
  const result = await db.query(
    `SELECT id, organizacion_id, nombre, dominio, sector, activo, creada_en
     FROM marcas
     WHERE organizacion_id = $1
     ORDER BY creada_en DESC`,
    [organizacionId]
  );
  return result.rows;
}

async function createBrand({ organizacionId, nombre, dominio = null, sector = null }) {
  const result = await db.query(
    `INSERT INTO marcas (organizacion_id, nombre, dominio, sector)
     VALUES ($1, $2, $3, $4)
     RETURNING id, organizacion_id, nombre, dominio, sector, activo, creada_en`,
    [organizacionId, nombre.trim(), dominio, sector]
  );
  return result.rows[0];
}

async function updateBrand({ organizacionId, id, nombre, dominio, sector, activo }) {
  const result = await db.query(
    `UPDATE marcas
     SET nombre = COALESCE($3, nombre),
         dominio = COALESCE($4, dominio),
         sector = COALESCE($5, sector),
         activo = COALESCE($6, activo)
     WHERE organizacion_id = $1 AND id = $2
     RETURNING id, organizacion_id, nombre, dominio, sector, activo, creada_en`,
    [
      organizacionId,
      id,
      nombre !== undefined ? nombre.trim() : null,
      dominio !== undefined ? dominio : null,
      sector !== undefined ? sector : null,
      activo !== undefined ? activo : null,
    ]
  );
  return result.rows[0] || null;
}

async function listCompetitors(organizacionId) {
  const result = await db.query(
    `SELECT id, organizacion_id, nombre, sitio_web, sector, activo, creado_en
     FROM competidores
     WHERE organizacion_id = $1
     ORDER BY creado_en DESC`,
    [organizacionId]
  );
  return result.rows;
}

async function createCompetitor({ organizacionId, nombre, sitioWeb = null, sector = null }) {
  const result = await db.query(
    `INSERT INTO competidores (organizacion_id, nombre, sitio_web, sector)
     VALUES ($1, $2, $3, $4)
     RETURNING id, organizacion_id, nombre, sitio_web, sector, activo, creado_en`,
    [organizacionId, nombre.trim(), sitioWeb, sector]
  );
  return result.rows[0];
}

async function updateCompetitor({ organizacionId, id, nombre, sitioWeb, sector, activo }) {
  const result = await db.query(
    `UPDATE competidores
     SET nombre = COALESCE($3, nombre),
         sitio_web = COALESCE($4, sitio_web),
         sector = COALESCE($5, sector),
         activo = COALESCE($6, activo)
     WHERE organizacion_id = $1 AND id = $2
     RETURNING id, organizacion_id, nombre, sitio_web, sector, activo, creado_en`,
    [
      organizacionId,
      id,
      nombre !== undefined ? nombre.trim() : null,
      sitioWeb !== undefined ? sitioWeb : null,
      sector !== undefined ? sector : null,
      activo !== undefined ? activo : null,
    ]
  );
  return result.rows[0] || null;
}

module.exports = {
  listBrands,
  createBrand,
  updateBrand,
  listCompetitors,
  createCompetitor,
  updateCompetitor,
};
