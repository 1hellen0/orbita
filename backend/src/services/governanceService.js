const bcrypt = require('bcrypt');
const governanceModel = require('../models/governanceModel');
const authModel = require('../models/authModel');

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function getLegalDocuments() {
  return {
    version: 'v1.0',
    marco_referencia:
      'Ley N.° 8968 de Protección de la Persona frente al Tratamiento de sus Datos Personales (Costa Rica) y su Reglamento Decreto Ejecutivo N.° 37554-JP.',
    politica_privacidad: {
      titulo: 'Política de Privacidad de Órbita',
      resumen:
        'Órbita recopila únicamente los datos necesarios para gestionar cuentas, organizaciones, campañas y análisis con evidencia.',
      datos_recopilados: [
        'Nombre, correo electrónico y contraseña almacenada exclusivamente como hash bcrypt.',
        'Datos de campañas, métricas, consultas y mensajes registrados por el equipo dentro de su espacio privado.',
        'Registros de aceptación de documentos legales y eventos de auditoría saneados (sin contraseñas, tokens ni mensajes completos).',
      ],
      terceros_y_ia:
        'Las consultas enviadas a proveedores de IA o APIs externas minimizan datos personales y nunca incluyen credenciales.',
      derechos:
        'Las personas usuarias pueden ejercer sus derechos de acceso, rectificación, eliminación y anonimización desde su perfil.',
    },
    terminos_condiciones: {
      titulo: 'Términos y Condiciones de Uso de Órbita',
      resumen:
        'Órbita es una herramienta de apoyo para planificar, monitorear y analizar campañas con evidencia y observabilidad GEO.',
      limites_ia: [
        'Las respuestas y recomendaciones generadas por IA son sugerencias revisables por personas y no constituyen verdades absolutas.',
        'Órbita separa la respuesta original observada de su interpretación y no garantiza menciones ni posicionamiento en modelos de terceros.',
      ],
      responsabilidades:
        'Cada organización es responsable de la veracidad de los datos que ingresa y de evitar cargar datos personales innecesarios en campos de texto libre.',
    },
  };
}

async function requestDeletion({ usuarioId, organizacionId = null, password, motivo = null }) {
  const usuario = await governanceModel.findUserWithPasswordById(usuarioId);
  if (!usuario || !usuario.activo) {
    throw createHttpError(404, 'Usuario no encontrado o ya desactivado.');
  }

  const passwordMatches = await bcrypt.compare(password, usuario.password_hash);
  if (!passwordMatches) {
    throw createHttpError(401, 'La contraseña actual es incorrecta.');
  }

  const solicitud = await governanceModel.createDeletionRequest({
    usuarioId,
    organizacionId,
    tipo: 'eliminacion',
    estado: 'completada',
    motivo,
    observacion: 'Cuenta desactivada y datos personales anonimizados tras confirmación de identidad.',
  });

  const usuarioAnonimizado = await governanceModel.anonymizeAndDeactivateUser(usuarioId);
  await governanceModel.deactivateUserMemberships(usuarioId);

  if (organizacionId) {
    await authModel.recordAuditEvent({
      organizacionId,
      usuarioId,
      accion: 'solicitud_eliminacion_completada',
      entidad: 'solicitudes_eliminacion',
      entidadId: solicitud.id,
      resultado: 'exito',
    });
  }

  return {
    solicitud,
    usuario: usuarioAnonimizado,
    mensaje: 'Tu cuenta ha sido desactivada y tus datos personales fueron anonimizados.',
  };
}

async function getAuditLogs({ organizacionId, limit = 20, offset = 0 }) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);
  return governanceModel.listAuditLogsByOrganization({
    organizacionId,
    limit: safeLimit,
    offset: safeOffset,
  });
}

module.exports = {
  getLegalDocuments,
  requestDeletion,
  getAuditLogs,
};
