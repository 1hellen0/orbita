process.env.NODE_ENV = 'test';

const jwt = require('jsonwebtoken');
const { env } = require('../src/config/env');
const { authJwt } = require('../src/middlewares/authJwt');
const { requireRole } = require('../src/middlewares/requireRole');
const { requireOrgMembership } = require('../src/middlewares/requireOrgMembership');
const { validateBody } = require('../src/middlewares/validateRequest');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
}));

const db = require('../src/config/db');

function createMockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('Middlewares de seguridad y validación', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('authJwt', () => {
    test('devuelve 401 si falta el header Authorization', () => {
      const req = { headers: {} };
      const res = createMockRes();
      const next = jest.fn();

      authJwt(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });

    test('devuelve 401 si el token expiró', () => {
      const expiredToken = jwt.sign(
        { sub: 'u1', correo: 'a@b.com', rol: 'analista' },
        env.jwtSecret,
        { expiresIn: -10 }
      );
      const req = { headers: { authorization: `Bearer ${expiredToken}` } };
      const res = createMockRes();
      const next = jest.fn();

      authJwt(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });

    test('llama next() y adjunta req.user con token válido', () => {
      const validToken = jwt.sign(
        { sub: '20000000-0000-4000-8000-000000000001', correo: 'admin@orbita.example', rol: 'administrador' },
        env.jwtSecret,
        { expiresIn: '1h' }
      );
      const req = { headers: { authorization: `Bearer ${validToken}` } };
      const res = createMockRes();
      const next = jest.fn();

      authJwt(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(req.user.rol).toBe('administrador');
    });
  });

  describe('requireRole', () => {
    test('devuelve 403 si el rol no está permitido', () => {
      const middleware = requireRole('administrador', 'auditor');
      const req = { user: { rol: 'cliente' } };
      const res = createMockRes();
      const next = jest.fn();

      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(next).not.toHaveBeenCalled();
    });

    test('llama next() si el rol está permitido', () => {
      const middleware = requireRole('administrador', 'auditor');
      const req = { user: { rol: 'auditor' } };
      const res = createMockRes();
      const next = jest.fn();

      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
    });
  });

  describe('requireOrgMembership', () => {
    const orgId = '10000000-0000-4000-8000-000000000001';
    const userId = '20000000-0000-4000-8000-000000000002';

    test('devuelve 403 si el usuario no es miembro activo de la organización', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      const req = { user: { sub: userId, organizacion_id: orgId }, params: {}, body: {}, query: {} };
      const res = createMockRes();
      const next = jest.fn();

      await requireOrgMembership(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(next).not.toHaveBeenCalled();
    });

    test('llama next() y actualiza req.user.rol con el rol fresco de la BD', async () => {
      db.query.mockResolvedValueOnce({
        rows: [{ id: 'm1', organizacion_id: orgId, usuario_id: userId, rol: 'cliente', activo: true }],
      });
      const req = {
        user: { sub: userId, organizacion_id: orgId, rol: 'administrador' },
        params: {},
        body: {},
        query: {},
      };
      const res = createMockRes();
      const next = jest.fn();

      await requireOrgMembership(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(req.membership.organizacion_id).toBe(orgId);
      expect(req.user.rol).toBe('cliente');
    });
  });

  describe('validateBody', () => {
    test('devuelve 400 cuando faltan campos o tienen formato inválido', () => {
      const middleware = validateBody([
        { field: 'correo', required: true, type: 'email' },
        { field: 'password', required: true, type: 'password', minLength: 8 },
      ]);
      const req = { body: { correo: 'no-es-correo', password: '123' } };
      const res = createMockRes();
      const next = jest.fn();

      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(next).not.toHaveBeenCalled();
    });
  });
});
