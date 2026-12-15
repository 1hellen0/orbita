process.env.NODE_ENV = 'test';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { env } = require('../src/config/env');

const mockClient = {
  query: jest.fn(),
  release: jest.fn(),
};

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  getClient: jest.fn(async () => mockClient),
}));

const db = require('../src/config/db');

describe('CRUD /api/organizations/members', () => {
  const orgId = '10000000-0000-4000-8000-000000000001';
  const adminId = '20000000-0000-4000-8000-000000000001';
  const analystId = '20000000-0000-4000-8000-000000000002';
  const targetId = '20000000-0000-4000-8000-000000000099';

  function signFor(sub, rol) {
    return jwt.sign({ sub, correo: `${rol}@orbita.ex`, organizacion_id: orgId, rol }, env.jwtSecret, {
      expiresIn: '1h',
    });
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('administrador lista miembros sin password_hash en GET /api/organizations/members', async () => {
    db.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        return { rows: [{ id: 'm1', organizacion_id: orgId, usuario_id: adminId, rol: 'administrador', activo: true }] };
      }
      if (sql.includes('FROM miembros_organizacion m')) {
        return {
          rows: [
            {
              usuario_id: adminId,
              nombre: 'Admin Demo',
              correo: 'admin@orbita.ex',
              rol: 'administrador',
              activo: true,
              creado_en: '2026-12-01T10:00:00Z',
            },
          ],
        };
      }
      return { rows: [] };
    });

    const res = await request(app)
      .get('/api/organizations/members')
      .set('Authorization', `Bearer ${signFor(adminId, 'administrador')}`);

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].password_hash).toBeUndefined();
    expect(res.body.items[0].correo).toBe('admin@orbita.ex');
  });

  test('roles distintos de administrador reciben 403 en GET/POST/PATCH/DELETE /api/organizations/members', async () => {
    db.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        return { rows: [{ id: 'm2', organizacion_id: orgId, usuario_id: analystId, rol: 'analista', activo: true }] };
      }
      return { rows: [] };
    });

    const token = signFor(analystId, 'analista');
    const rGet = await request(app).get('/api/organizations/members').set('Authorization', `Bearer ${token}`);
    const rPost = await request(app)
      .post('/api/organizations/members')
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: 'Nuevo', correo: 'nuevo@orbita.ex', password: 'secret123', rol: 'cliente' });
    const rPatch = await request(app)
      .patch(`/api/organizations/members/${targetId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ rol: 'cliente' });
    const rDel = await request(app)
      .delete(`/api/organizations/members/${targetId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(rGet.status).toBe(403);
    expect(rPost.status).toBe(403);
    expect(rPatch.status).toBe(403);
    expect(rDel.status).toBe(403);
  });

  test('administrador crea miembro en transacción con 201 y devuelve 409 si el correo ya pertenece a la org', async () => {
    db.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        return { rows: [{ id: 'm1', organizacion_id: orgId, usuario_id: adminId, rol: 'administrador', activo: true }] };
      }
      return { rows: [] };
    });

    mockClient.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM usuarios')) return { rows: [] };
      if (sql.includes('INSERT INTO usuarios')) {
        return {
          rows: [{ id: targetId, nombre: 'Laura Analista', correo: 'laura@orbita.ex', creado_en: '2026-12-15T10:00:00Z' }],
        };
      }
      if (sql.includes('INSERT INTO miembros_organizacion')) {
        return { rows: [{ usuario_id: targetId, rol: 'analista', activo: true }] };
      }
      return { rows: [] };
    });

    const res201 = await request(app)
      .post('/api/organizations/members')
      .set('Authorization', `Bearer ${signFor(adminId, 'administrador')}`)
      .send({ nombre: 'Laura Analista', correo: 'laura@orbita.ex', password: 'password123', rol: 'analista' });

    expect(res201.status).toBe(201);
    expect(res201.body.member.usuario_id).toBe(targetId);
    expect(res201.body.member.rol).toBe('analista');
    expect(res201.body.member.password_hash).toBeUndefined();

    mockClient.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM usuarios')) {
        return { rows: [{ id: targetId, nombre: 'Laura Analista', correo: 'laura@orbita.ex' }] };
      }
      if (sql.includes('FROM miembros_organizacion')) {
        return { rows: [{ id: 'm-existing' }] };
      }
      return { rows: [] };
    });

    const res409 = await request(app)
      .post('/api/organizations/members')
      .set('Authorization', `Bearer ${signFor(adminId, 'administrador')}`)
      .send({ nombre: 'Laura Analista', correo: 'laura@orbita.ex', password: 'password123', rol: 'analista' });

    expect(res409.status).toBe(409);
  });

  test('PATCH y DELETE actualizan/retiran miembro y bloquean con 400 auto-degradación o auto-eliminación', async () => {
    db.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion m') && sql.includes('JOIN usuarios u')) {
        return {
          rows: [{ usuario_id: targetId, nombre: 'Laura Analista', correo: 'laura@orbita.ex', rol: 'auditor', activo: false }],
        };
      }
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        return { rows: [{ id: 'm1', organizacion_id: orgId, usuario_id: adminId, rol: 'administrador', activo: true }] };
      }
      if (sql.includes('UPDATE miembros_organizacion')) {
        return { rows: [{ usuario_id: targetId, rol: 'auditor', activo: false }] };
      }
      if (sql.includes('DELETE FROM miembros_organizacion')) {
        return { rows: [{ usuario_id: targetId }] };
      }
      return { rows: [] };
    });

    const token = signFor(adminId, 'administrador');

    const selfPatch = await request(app)
      .patch(`/api/organizations/members/${adminId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ rol: 'cliente' });
    expect(selfPatch.status).toBe(400);

    const selfDeactivate = await request(app)
      .patch(`/api/organizations/members/${adminId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ activo: false });
    expect(selfDeactivate.status).toBe(400);

    const selfDelete = await request(app)
      .delete(`/api/organizations/members/${adminId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(selfDelete.status).toBe(400);

    const okPatch = await request(app)
      .patch(`/api/organizations/members/${targetId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ rol: 'auditor', activo: false });
    expect(okPatch.status).toBe(200);
    expect(okPatch.body.member.rol).toBe('auditor');

    const okDel = await request(app)
      .delete(`/api/organizations/members/${targetId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(okDel.status).toBe(200);
    expect(okDel.body.deleted).toBe(true);
  });
});
