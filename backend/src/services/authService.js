const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const authModel = require('../models/authModel');
const { hashToken } = require('../middlewares/authJwt');

const BCRYPT_ROUNDS = 10;
const LEGAL_DOC_VERSION = 'v1.0';

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function signAccessToken({ id, correo, organizacionId = null, rol = null }) {
  return jwt.sign(
    {
      sub: id,
      correo,
      organizacion_id: organizacionId,
      rol,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function register({
  nombre,
  correo,
  password,
  acepta_terminos,
  acepta_privacidad,
  organizacion_nombre,
  sector,
  pais,
}) {
  if (acepta_terminos !== true || acepta_privacidad !== true) {
    throw createHttpError(
      400,
      'Debes aceptar los términos y condiciones y la política de privacidad para registrarte.'
    );
  }

  const existing = await authModel.findUserByEmail(correo);
  if (existing) {
    throw createHttpError(409, 'Ya existe una cuenta registrada con ese correo electrónico.');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const usuario = await authModel.createUser({ nombre, correo, passwordHash });

  let organizacion = null;
  let membresia = null;

  if (organizacion_nombre && organizacion_nombre.trim()) {
    organizacion = await authModel.createOrganization({
      nombre: organizacion_nombre,
      sector: sector || null,
      pais: pais || null,
    });
    membresia = await authModel.createMembership({
      organizacionId: organizacion.id,
      usuarioId: usuario.id,
      rol: 'administrador',
    });
  }

  const organizacionId = organizacion ? organizacion.id : null;

  await authModel.recordDocumentAcceptance({
    usuarioId: usuario.id,
    organizacionId,
    tipoDocumento: 'terminos_condiciones',
    versionDocumento: LEGAL_DOC_VERSION,
  });

  await authModel.recordDocumentAcceptance({
    usuarioId: usuario.id,
    organizacionId,
    tipoDocumento: 'politica_privacidad',
    versionDocumento: LEGAL_DOC_VERSION,
  });

  if (organizacionId) {
    await authModel.recordAuditEvent({
      organizacionId,
      usuarioId: usuario.id,
      accion: 'usuario_registrado',
      entidad: 'usuarios',
      entidadId: usuario.id,
      resultado: 'exito',
    });
  }

  const token = signAccessToken({
    id: usuario.id,
    correo: usuario.correo,
    organizacionId,
    rol: membresia ? membresia.rol : null,
  });

  return {
    usuario,
    organizacion,
    rol: membresia ? membresia.rol : null,
    token,
  };
}

async function login({ correo, password }) {
  const usuario = await authModel.findUserByEmail(correo);
  if (!usuario || !usuario.activo) {
    throw createHttpError(401, 'Credenciales inválidas.');
  }

  const passwordMatches = await bcrypt.compare(password, usuario.password_hash);
  if (!passwordMatches) {
    throw createHttpError(401, 'Credenciales inválidas.');
  }

  const membresias = await authModel.findActiveMembershipsByUser(usuario.id);
  const primaryMembership = membresias[0] || null;

  const organizacionId = primaryMembership ? primaryMembership.organizacion_id : null;
  const rol = primaryMembership ? primaryMembership.rol : null;

  const token = signAccessToken({
    id: usuario.id,
    correo: usuario.correo,
    organizacionId,
    rol,
  });

  return {
    usuario: {
      id: usuario.id,
      nombre: usuario.nombre,
      correo: usuario.correo,
      activo: usuario.activo,
      creado_en: usuario.creado_en,
      actualizado_en: usuario.actualizado_en,
    },
    organizacion_id: organizacionId,
    rol,
    membresias,
    token,
  };
}

async function getProfile(usuarioId) {
  const usuario = await authModel.findUserById(usuarioId);
  if (!usuario || !usuario.activo) {
    throw createHttpError(404, 'Usuario no encontrado.');
  }
  const membresias = await authModel.findActiveMembershipsByUser(usuarioId);
  return { usuario, membresias };
}

async function logout({ token, user }) {
  if (!token || !user || !user.sub) {
    throw createHttpError(401, 'Token de autenticación requerido.');
  }
  const tokenHash = hashToken(token);
  const expiresAt = user.exp
    ? new Date(user.exp * 1000).toISOString()
    : new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();

  await authModel.revokeToken({
    tokenHash,
    usuarioId: user.sub,
    expiresAt,
  });

  return { message: 'Sesión cerrada correctamente' };
}

module.exports = {
  register,
  login,
  getProfile,
  logout,
  LEGAL_DOC_VERSION,
};
