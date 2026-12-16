const reportChatService = require('../services/reportChatService');
const conversationalHistoryAgent = require('../services/agents/conversationalHistoryAgent');

function orgId(req) {
  return (req.membership && req.membership.organizacion_id) || req.user.organizacion_id;
}

async function listConversations(req, res, next) {
  try {
    const items = await reportChatService.listConversations({
      organizacionId: orgId(req),
      usuarioId: req.user.sub,
      rol: req.user.rol,
    });
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function createConversation(req, res, next) {
  try {
    const conv = await reportChatService.createConversation({
      organizacionId: orgId(req),
      usuarioId: req.user.sub,
      titulo: req.body.titulo || null,
    });
    return res.status(201).json(conv);
  } catch (err) {
    return next(err);
  }
}

async function listMessages(req, res, next) {
  try {
    const items = await reportChatService.listMessages({
      organizacionId: orgId(req),
      conversacionId: req.params.id,
      usuarioId: req.user.sub,
      rol: req.user.rol,
    });
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function postMessage(req, res, next) {
  try {
    const result = await conversationalHistoryAgent.execute({
      organizacionId: orgId(req),
      usuarioId: req.user.sub,
      rol: req.user.rol,
      conversacionId: req.params.id,
      contenido: req.body.contenido,
    });
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}

async function listReports(req, res, next) {
  try {
    const items = await reportChatService.listReports(orgId(req));
    return res.status(200).json({ items });
  } catch (err) {
    return next(err);
  }
}

async function createReport(req, res, next) {
  try {
    const report = await reportChatService.createReport({
      organizacionId: orgId(req),
      creadoPor: req.user.sub,
      payload: req.body,
    });
    return res.status(201).json(report);
  } catch (err) {
    return next(err);
  }
}

async function deleteConversation(req, res, next) {
  try {
    const result = await reportChatService.deleteConversation({
      organizacionId: orgId(req),
      id: req.params.id,
      usuarioId: req.user.sub,
      rol: req.user.rol,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function deleteReport(req, res, next) {
  try {
    const result = await reportChatService.deleteReport({
      organizacionId: orgId(req),
      id: req.params.id,
    });
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listConversations,
  createConversation,
  listMessages,
  postMessage,
  deleteConversation,
  listReports,
  createReport,
  deleteReport,
};
