const bcrypt = require('bcrypt');
const pdfParseModule = require('pdf-parse');
const organizationModel = require('../models/organizationModel');
const aiProvider = require('../services/ai/aiProvider');

const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;
const BCRYPT_ROUNDS = 10;

function orgId(req) {
  return (req.membership && req.membership.organizacion_id) || req.user.organizacion_id;
}

async function extractPdfText(buffer) {
  if (typeof pdfParseModule === 'function') {
    const res = await pdfParseModule(buffer);
    return String(res?.text || '').trim();
  }
  if (pdfParseModule && typeof pdfParseModule.PDFParse === 'function') {
    const parser = new pdfParseModule.PDFParse({ data: buffer });
    try {
      const res = await parser.getText();
      return String(res?.text || '').trim();
    } finally {
      if (typeof parser.destroy === 'function') {
        await parser.destroy().catch(() => {});
      }
    }
  }
  return '';
}

function normalizeBrandBookPayload(body = {}) {
  const rawColors = Array.isArray(body.colores_hex) ? body.colores_hex : [];
  const cleanColors = rawColors
    .map((c) => String(c || '').trim().toUpperCase())
    .filter((c) => HEX_REGEX.test(c))
    .slice(0, 3);

  return {
    nombre_marca: String(body.nombre_marca || '').trim().slice(0, 120),
    colores_hex: cleanColors.length > 0 ? cleanColors : ['#06392C', '#CD9BFF', '#E6FF3A'],
    tipografia: String(body.tipografia || '').trim().slice(0, 120),
    tono_voz: String(body.tono_voz || '').trim().slice(0, 300),
    lineamientos: String(body.lineamientos || '').trim().slice(0, 1500),
    ...(body.pdf_nombre ? { pdf_nombre: String(body.pdf_nombre).trim().slice(0, 200) } : {}),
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

async function uploadBrandBookPdf(req, res, next) {
  try {
    const id = orgId(req);
    const filename = String(req.body.filename || 'libro-marca.pdf').trim().slice(0, 200);
    const rawB64 = String(req.body.pdfBase64 || '').trim();
    const cleanB64 = rawB64.replace(/^data:application\/pdf;base64,/i, '');
    const buffer = Buffer.from(cleanB64, 'base64');

    if (!buffer || buffer.length === 0) {
      return res.status(400).json({ error: 'El archivo PDF está vacío o no es válido.' });
    }

    let extractedText = '';
    try {
      extractedText = await extractPdfText(buffer);
    } catch (_pdfErr) {
      extractedText = '';
    }

    const fallbackName = filename.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
    const foundHexes = (extractedText.match(/#[0-9a-fA-F]{6}/g) || []).slice(0, 3);

    let aiData = null;
    if (extractedText.length >= 20) {
      try {
        const aiRes = await aiProvider.generateStructured({
          systemInstruction:
            'Eres un especialista en identidad visual. Lee el texto extraído de un Libro de Marca (PDF) y devuelve ÚNICAMENTE un JSON válido con las claves exactas: ' +
            'nombre_marca (string), colores_hex (array exacto de 3 hex #RRGGBB reales encontrados o acordes a la marca), tipografia (string), tono_voz (string breve), lineamientos (resumen claro de reglas visuales y de comunicación).',
          prompt: JSON.stringify({
            nombre_archivo: filename,
            texto_pdf: extractedText.slice(0, 12000),
          }),
        });
        aiData = aiRes?.data || null;
        if (!aiData && aiRes?.text) {
          const cleaned = String(aiRes.text)
            .replace(/```json\s*/gi, '')
            .replace(/```\s*/g, '')
            .trim();
          aiData = JSON.parse(cleaned);
        }
      } catch (_aiErr) {
        aiData = null;
      }
    }

    const normalized = normalizeBrandBookPayload({
      nombre_marca: aiData?.nombre_marca || fallbackName || 'Marca de la organización',
      colores_hex:
        Array.isArray(aiData?.colores_hex) && aiData.colores_hex.length > 0
          ? aiData.colores_hex
          : foundHexes.length > 0
            ? foundHexes
            : ['#06392C', '#CD9BFF', '#E6FF3A'],
      tipografia: aiData?.tipografia || 'Faustina + Instrument Sans',
      tono_voz:
        aiData?.tono_voz ||
        (extractedText.length < 20
          ? 'Editorial y claro (PDF con poco texto legible; puedes ajustar manualmente si deseas)'
          : 'Editorial, claro y consistente con el documento de marca'),
      lineamientos:
        aiData?.lineamientos ||
        (extractedText.slice(0, 600) ||
          `Libro de marca cargado desde ${filename}.`),
      pdf_nombre: filename,
    });

    const org = await organizationModel.updateBrandBook(id, normalized);
    if (!org) {
      return res.status(404).json({ error: 'Organización no encontrada.' });
    }

    return res.status(200).json({
      organizacion_id: org.id,
      organizacion_nombre: org.nombre,
      libro_marca: org.libro_marca_json || normalized,
      texto_extraido_chars: extractedText.length,
    });
  } catch (err) {
    return next(err);
  }
}

async function listMembers(req, res, next) {
  try {
    const items = await organizationModel.listMembers(orgId(req));
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function createMember(req, res, next) {
  try {
    const nombre = String(req.body.nombre || '').trim();
    const correo = String(req.body.correo || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const rol = String(req.body.rol || '').trim();

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const member = await organizationModel.createMemberTransaction({
      organizacionId: orgId(req),
      actorUserId: req.user.sub,
      nombre,
      correo,
      passwordHash,
      rol,
    });

    return res.status(201).json({ member });
  } catch (err) {
    return next(err);
  }
}

async function updateMember(req, res, next) {
  try {
    const targetUserId = req.params.userId;
    const { rol, activo } = req.body;

    if (targetUserId === req.user.sub) {
      if (activo === false || (rol && rol !== 'administrador')) {
        return res.status(400).json({
          error: 'No puedes quitarte tu propio rol de administrador ni desactivarte a ti mismo.',
        });
      }
    }

    const member = await organizationModel.updateMember({
      organizacionId: orgId(req),
      actorUserId: req.user.sub,
      targetUserId,
      rol: rol || null,
      activo: typeof activo === 'boolean' ? activo : null,
    });

    if (!member) {
      return res.status(404).json({ error: 'Miembro no encontrado en la organización.' });
    }

    return res.status(200).json({ member });
  } catch (err) {
    return next(err);
  }
}

async function deleteMember(req, res, next) {
  try {
    const targetUserId = req.params.userId;

    if (targetUserId === req.user.sub) {
      return res.status(400).json({
        error: 'No puedes eliminar tu propia membresía de administrador.',
      });
    }

    const deleted = await organizationModel.deleteMember({
      organizacionId: orgId(req),
      actorUserId: req.user.sub,
      targetUserId,
    });

    if (!deleted) {
      return res.status(404).json({ error: 'Miembro no encontrado en la organización.' });
    }

    return res.status(200).json({ deleted: true, usuario_id: targetUserId });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getBrandBook,
  updateBrandBook,
  uploadBrandBookPdf,
  listMembers,
  createMember,
  updateMember,
  deleteMember,
};
