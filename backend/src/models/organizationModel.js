const db = require('../config/db');

async function getBrandBook(organizacionId) {
  const res = await db.query(
    `SELECT id, nombre, libro_marca_json
     FROM organizaciones
     WHERE id = $1`,
    [organizacionId]
  );
  return res.rows[0] || null;
}

async function updateBrandBook(organizacionId, libroMarca) {
  const res = await db.query(
    `UPDATE organizaciones
     SET libro_marca_json = $2::jsonb
     WHERE id = $1
     RETURNING id, nombre, libro_marca_json`,
    [organizacionId, JSON.stringify(libroMarca)]
  );
  return res.rows[0] || null;
}

module.exports = {
  getBrandBook,
  updateBrandBook,
};
