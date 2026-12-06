process.env.NODE_ENV = 'test';

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { env } = require('../src/config/env');
const authService = require('../src/services/authService');

jest.mock('../src/models/authModel');
const authModel = require('../src/models/authModel');

describe('authService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    test('rechaza el registro si falta aceptación de términos o privacidad', async () => {
      await expect(
        authService.register({
          nombre: 'Ana Prueba',
          correo: 'ana@orbita.example',
          password: 'Password123!',
          acepta_terminos: true,
          acepta_privacidad: false,
        })
      ).rejects.toMatchObject({ statusCode: 400 });

      expect(authModel.createUser).not.toHaveBeenCalled();
    });

    test('hashea la contraseña con bcrypt, guarda aceptaciones legales y devuelve JWT sin password_hash', async () => {
      const userId = '20000000-0000-4000-8000-000000000010';
      const orgId = '10000000-0000-4000-8000-000000000010';

      authModel.findUserByEmail.mockResolvedValueOnce(null);
      authModel.createUser.mockResolvedValueOnce({
        id: userId,
        nombre: 'Ana Prueba',
        correo: 'ana@orbita.example',
        activo: true,
      });
      authModel.createOrganization.mockResolvedValueOnce({
        id: orgId,
        nombre: 'Agencia Ana',
      });
      authModel.createMembership.mockResolvedValueOnce({
        id: 'm-1',
        organizacion_id: orgId,
        usuario_id: userId,
        rol: 'administrador',
        activo: true,
      });
      authModel.recordDocumentAcceptance.mockResolvedValue({ id: 'acc-1' });
      authModel.recordAuditEvent.mockResolvedValue({ id: 'aud-1' });

      const result = await authService.register({
        nombre: 'Ana Prueba',
        correo: 'ana@orbita.example',
        password: 'Password123!',
        acepta_terminos: true,
        acepta_privacidad: true,
        organizacion_nombre: 'Agencia Ana',
      });

      const createdArg = authModel.createUser.mock.calls[0][0];
      expect(createdArg.passwordHash).not.toBe('Password123!');
      expect(await bcrypt.compare('Password123!', createdArg.passwordHash)).toBe(true);

      expect(authModel.recordDocumentAcceptance).toHaveBeenCalledTimes(2);
      expect(authModel.recordDocumentAcceptance).toHaveBeenCalledWith(
        expect.objectContaining({ tipoDocumento: 'terminos_condiciones', versionDocumento: 'v1.0' })
      );
      expect(authModel.recordDocumentAcceptance).toHaveBeenCalledWith(
        expect.objectContaining({ tipoDocumento: 'politica_privacidad', versionDocumento: 'v1.0' })
      );

      expect(result.usuario.password_hash).toBeUndefined();
      const decoded = jwt.verify(result.token, env.jwtSecret);
      expect(decoded.sub).toBe(userId);
      expect(decoded.organizacion_id).toBe(orgId);
      expect(decoded.rol).toBe('administrador');
    });
  });

  describe('login', () => {
    test('rechaza contraseña incorrecta con 401', async () => {
      const hash = await bcrypt.hash('Correcta123!', 10);
      authModel.findUserByEmail.mockResolvedValueOnce({
        id: '20000000-0000-4000-8000-000000000011',
        nombre: 'Luis',
        correo: 'luis@orbita.example',
        password_hash: hash,
        activo: true,
      });

      await expect(
        authService.login({ correo: 'luis@orbita.example', password: 'Incorrecta!' })
      ).rejects.toMatchObject({ statusCode: 401 });
    });

    test('devuelve JWT válido y usuario sin password_hash con credenciales correctas', async () => {
      const userId = '20000000-0000-4000-8000-000000000011';
      const orgId = '10000000-0000-4000-8000-000000000011';
      const hash = await bcrypt.hash('Correcta123!', 10);

      authModel.findUserByEmail.mockResolvedValueOnce({
        id: userId,
        nombre: 'Luis',
        correo: 'luis@orbita.example',
        password_hash: hash,
        activo: true,
      });
      authModel.findActiveMembershipsByUser.mockResolvedValueOnce([
        { id: 'm1', organizacion_id: orgId, usuario_id: userId, rol: 'analista', activo: true },
      ]);

      const result = await authService.login({
        correo: 'luis@orbita.example',
        password: 'Correcta123!',
      });

      expect(result.usuario.password_hash).toBeUndefined();
      expect(result.rol).toBe('analista');
      const decoded = jwt.verify(result.token, env.jwtSecret);
      expect(decoded.sub).toBe(userId);
      expect(decoded.rol).toBe('analista');
      expect(decoded.organizacion_id).toBe(orgId);
    });
  });
});
