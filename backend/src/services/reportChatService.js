const reportChatModel = require('../models/reportChatModel');

function createError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function listConversations({ organizacionId, usuarioId, rol }) {
  const onlyOwn = rol === 'cliente';
  return reportChatModel.listConversations(organizacionId, usuarioId, onlyOwn);
}

async function createConversation({ organizacionId, usuarioId, titulo }) {
  return reportChatModel.createConversation({ organizacionId, usuarioId, titulo });
}

async function listMessages({ organizacionId, conversacionId, usuarioId, rol }) {
  const conv = await reportChatModel.getConversationById(organizacionId, conversacionId);
  if (!conv) {
    throw createError(404, 'Conversación no encontrada en esta organización.');
  }
  if (rol === 'cliente' && conv.usuario_id !== usuarioId) {
    throw createError(403, 'Solo puedes consultar tus propias conversaciones.');
  }
  return reportChatModel.listMessages(organizacionId, conversacionId);
}

function validateReportSourceByType({ tipo, campana_id, busqueda_competencia_id, conversacion_id }) {
  const hasCampana = Boolean(campana_id);
  const hasBusqueda = Boolean(busqueda_competencia_id);
  const hasConversacion = Boolean(conversacion_id);

  if (tipo === 'campana' && (!hasCampana || hasBusqueda || hasConversacion)) {
    throw createError(
      400,
      "Un informe de tipo 'campana' requiere únicamente 'campana_id' y debe dejar nulas las otras dos fuentes."
    );
  }
  if (tipo === 'competencia' && (!hasBusqueda || hasCampana || hasConversacion)) {
    throw createError(
      400,
      "Un informe de tipo 'competencia' requiere únicamente 'busqueda_competencia_id' y debe dejar nulas las otras dos fuentes."
    );
  }
  if (tipo === 'analisis_chat' && (!hasConversacion || hasCampana || hasBusqueda)) {
    throw createError(
      400,
      "Un informe de tipo 'analisis_chat' requiere únicamente 'conversacion_id' y debe dejar nulas las otras dos fuentes."
    );
  }
}

async function listReports(organizacionId) {
  return reportChatModel.listReports(organizacionId);
}

async function createReport({ organizacionId, creadoPor, payload }) {
  validateReportSourceByType(payload);

  const fuenteId =
    payload.conversacion_id || payload.busqueda_competencia_id || payload.campana_id;
  // Sin archivo físico, ruta_storage es una referencia lógica al origen del informe.
  const rutaProvista = Boolean(payload.ruta_storage && String(payload.ruta_storage).trim());
  const rutaStorage = rutaProvista
    ? payload.ruta_storage
    : `informe://${payload.tipo}/${fuenteId}`;
  const formato = payload.formato || (rutaProvista ? 'pdf' : 'texto');

  return reportChatModel.createReport({
    organizacionId,
    creadoPor,
    campanaId: payload.campana_id || null,
    busquedaCompetenciaId: payload.busqueda_competencia_id || null,
    conversacionId: payload.conversacion_id || null,
    tipo: payload.tipo,
    titulo: payload.titulo,
    rutaStorage,
    formato,
    resumen: payload.resumen || null,
  });
}

async function deleteConversation({ organizacionId, id, usuarioId, rol }) {
  const conv = await reportChatModel.getConversationById(organizacionId, id);
  if (!conv) {
    throw createError(404, 'Conversación no encontrada en esta organización.');
  }
  if (rol === 'cliente' && conv.usuario_id !== usuarioId) {
    throw createError(403, 'Solo puedes eliminar tus propias conversaciones.');
  }
  const deleted = await reportChatModel.deleteConversationTransaction(organizacionId, id);
  if (!deleted) {
    throw createError(404, 'Conversación no encontrada en esta organización.');
  }
  return { deleted: true, id: deleted.id };
}

async function deleteReport({ organizacionId, id }) {
  const deleted = await reportChatModel.deleteReport(organizacionId, id);
  if (!deleted) {
    throw createError(404, 'Informe no encontrado en esta organización.');
  }
  return { deleted: true, id: deleted.id };
}

module.exports = {
  listConversations,
  createConversation,
  listMessages,
  deleteConversation,
  listReports,
  createReport,
  deleteReport,
  validateReportSourceByType,
};
