const organizationModel = require('../models/organizationModel');

const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

function orgId(req) {
  return (req.membership && req.membership.organizacion_id) || req.user.organizacion_id;
}

function normalizeBrandBookPayload(body = {}) {
  const rawColors = Array.isArray(body.colores_hex) ? body.colores_hex : [];
  const cleanColors = rawColors
    .map((c) => String(c || '').trim())
    .filter((c) => HEX_REGEX.test(c))
    .slice(0, 3);

  return {
    nombre_marca: String(body.nombre_marca || '').trim().slice(0, 120),
    colores_hex: cleanColors.length > 0 ? cleanColors : ['#06392C', '#CD9BFF', '#E6FF3A'],
    tipografia: String(body.tipografia || '').trim().slice(0, 120),
    tono_voz: String(body.tono_voz || '').trim().slice(0, 300),
    lineamientos: String(body.lineamientos || '').trim().slice(0, 1500),
  };
}

async function getBrandBook(req, res, next) {
  try {
    const id = orgId(req);
    const org = await organizationModel.getBrandBook(id);
    if (!org) {
      return res.status(404).json({ error: 'Organización no encontrada.' });
    }
    return res.status(200).json({
      organizacion_id: org.id,
      organizacion_nombre: org.nombre,
      libro_marca: org.libro_marca_json || null,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateBrandBook(req, res, next) {
  try {
    const id = orgId(req);
    const normalized = normalizeBrandBookPayload(req.body);
    const org = await organizationModel.updateBrandBook(id, normalized);
    if (!org) {
      return res.status(404).json({ error: 'Organización no encontrada.' });
    }
    return res.status(200).json({
      organizacion_id: org.id,
      organizacion_nombre: org.nombre,
      libro_marca: org.libro_marca_json || normalized,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getBrandBook,
  updateBrandBook,
};
