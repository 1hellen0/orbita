process.env.NODE_ENV = 'test';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { env } = require('../src/config/env');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
}));

const db = require('../src/config/db');

describe('POST /api/auth/logout y revocación real de JWT', () => {
  const revokedHashes = new Set();

  beforeEach(() => {
    jest.clearAllMocks();
    revokedHashes.clear();

    db.query.mockImplementation(async (sql, params) => {
      if (sql.includes('INSERT INTO tokens_revocados')) {
        revokedHashes.add(params[0]);
        return { rows: [{ id: 'rev-1', token_hash: params[0] }] };
      }
      if (sql.includes('FROM tokens_revocados')) {
        return { rows: revokedHashes.has(params[0]) ? [{ '?column?': 1 }] : [] };
      }
      if (sql.includes('FROM usuarios')) {
        return {
          rows: [
            {
              id: '20000000-0000-4000-8000-000000000001',
              nombre: 'Admin Demo',
              correo: 'admin.demo@orbita.example',
              activo: true,
            },
          ],
        };
      }
      if (sql.includes('FROM miembros_organizacion')) {
        return { rows: [] };
      }
      return { rows: [] };
    });
  });

  test('revoca el JWT en POST /api/auth/logout y devuelve 401 al reutilizarlo en GET /api/auth/me', async () => {
    const token = jwt.sign(
      {
        sub: '20000000-0000-4000-8000-000000000001',
        correo: 'admin.demo@orbita.example',
        organizacion_id: '10000000-0000-4000-8000-000000000001',
        rol: 'administrador',
      },
      env.jwtSecret,
      { expiresIn: '1h' }
    );

    // Antes del logout, /api/auth/me responde 200
    const beforeRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(beforeRes.status).toBe(200);

    // Logout revoca el token
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.message).toBe('Sesión cerrada correctamente');

    // Después del logout, el mismo token recibe 401 en /api/auth/me
    const afterRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(afterRes.status).toBe(401);
  });
});
