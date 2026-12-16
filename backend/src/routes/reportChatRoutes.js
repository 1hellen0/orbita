const express = require('express');
const reportChatController = require('../controllers/reportChatController');
const { authJwt } = require('../middlewares/authJwt');
const { requireRole } = require('../middlewares/requireRole');
const { requireOrgMembership } = require('../middlewares/requireOrgMembership');
const { validateBody } = require('../middlewares/validateRequest');

const router = express.Router();

const READ_ROLES = ['administrador', 'analista', 'cliente', 'auditor'];
const CHAT_WRITE_ROLES = ['administrador', 'analista', 'cliente'];
const REPORT_WRITE_ROLES = ['administrador', 'analista'];
const REPORT_TYPES = ['campana', 'competencia', 'analisis_chat'];

router.get(
  '/conversations',
  authJwt,
  requireRole(...READ_ROLES),
  requireOrgMembership,
  reportChatController.listConversations
);
router.post(
  '/conversations',
  authJwt,
  requireRole(...CHAT_WRITE_ROLES),
  requireOrgMembership,
  validateBody([{ field: 'titulo', required: false, type: 'string', maxLength: 180 }]),
  reportChatController.createConversation
);
router.get(
  '/conversations/:id/messages',
  authJwt,
  requireRole(...READ_ROLES),
  requireOrgMembership,
  reportChatController.listMessages
);
router.post(
  '/conversations/:id/messages',
  authJwt,
  requireRole(...CHAT_WRITE_ROLES),
  requireOrgMembership,
  validateBody([{ field: 'contenido', required: true, type: 'string', minLength: 1 }]),
  reportChatController.postMessage
);
router.delete(
  '/conversations/:id',
  authJwt,
  requireRole(...CHAT_WRITE_ROLES),
  requireOrgMembership,
  reportChatController.deleteConversation
);
router.delete(
  '/chat/conversations/:id',
  authJwt,
  requireRole(...CHAT_WRITE_ROLES),
  requireOrgMembership,
  reportChatController.deleteConversation
);

router.get(
  '/reports',
  authJwt,
  requireRole(...READ_ROLES),
  requireOrgMembership,
  reportChatController.listReports
);
router.post(
  '/reports',
  authJwt,
  requireRole(...REPORT_WRITE_ROLES),
  requireOrgMembership,
  validateBody([
    { field: 'tipo', required: true, enumValues: REPORT_TYPES },
    { field: 'titulo', required: true, type: 'string', minLength: 2, maxLength: 200 },
    { field: 'ruta_storage', required: false, type: 'string', maxLength: 1000 },
    { field: 'resumen', required: false, type: 'string', maxLength: 20000 },
    { field: 'campana_id', required: false, type: 'uuid' },
    { field: 'busqueda_competencia_id', required: false, type: 'uuid' },
    { field: 'conversacion_id', required: false, type: 'uuid' },
  ]),
  reportChatController.createReport
);
router.delete(
  '/reports/:id',
  authJwt,
  requireRole(...REPORT_WRITE_ROLES),
  requireOrgMembership,
  reportChatController.deleteReport
);

module.exports = router;
