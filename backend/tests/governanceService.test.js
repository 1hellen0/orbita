process.env.NODE_ENV = 'test';

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { env } = require('../src/config/env');
const governanceService = require('../src/services/governanceService');
const app = require('../src/app');

jest.mock('../src/models/governanceModel');
jest.mock('../src/models/authModel');
jest.mock('../src/config/db', () => ({
  query: jest.fn(),
}));

const governanceModel = require('../src/models/governanceModel');
const authModel = require('../src/models/authModel');
const db = require('../src/config/db');

describe('governanceService y rutas de gobernanza', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('requestDeletion rechaza contraseña incorrecta con 401', async () => {
    const hash = await bcrypt.hash('ClaveReal123!', 10);
    governanceModel.findUserWithPasswordById.mockResolvedValueOnce({
      id: '20000000-0000-4000-8000-000000000020',
      nombre: 'María',
      correo: 'maria@orbita.example',
      password_hash: hash,
      activo: true,
    });

    await expect(
      governanceService.requestDeletion({
        usuarioId: '20000000-0000-4000-8000-000000000020',
        organizacionId: '10000000-0000-4000-8000-000000000020',
        password: 'ClaveIncorrecta',
      })
    ).rejects.toMatchObject({ statusCode: 401 });

    expect(governanceModel.anonymizeAndDeactivateUser).not.toHaveBeenCalled();
  });

  test('requestDeletion registra la solicitud, anonimiza y desactiva al usuario', async () => {
    const userId = '20000000-0000-4000-8000-000000000020';
    const orgId = '10000000-0000-4000-8000-000000000020';
    const hash = await bcrypt.hash('ClaveReal123!', 10);

    governanceModel.findUserWithPasswordById.mockResolvedValueOnce({
      id: userId,
      nombre: 'María',
      correo: 'maria@orbita.example',
      password_hash: hash,
      activo: true,
    });
    governanceModel.createDeletionRequest.mockResolvedValueOnce({
      id: 'sol-1',
      usuario_id: userId,
      tipo: 'eliminacion',
      estado: 'completada',
    });
    governanceModel.anonymizeAndDeactivateUser.mockResolvedValueOnce({
      id: userId,
      nombre: 'Usuario anonimizado',
      correo: `anon_${userId}@anonimizado.orbita.invalid`,
      activo: false,
    });
    governanceModel.deactivateUserMemberships.mockResolvedValueOnce([{ id: 'm1', activo: false }]);
    authModel.recordAuditEvent.mockResolvedValueOnce({ id: 'aud-del-1' });

    const result = await governanceService.requestDeletion({
      usuarioId: userId,
      organizacionId: orgId,
      password: 'ClaveReal123!',
      motivo: 'Ya no deseo usar la plataforma',
    });

    expect(governanceModel.createDeletionRequest).toHaveBeenCalledTimes(1);
    expect(governanceModel.anonymizeAndDeactivateUser).toHaveBeenCalledWith(userId);
    expect(governanceModel.deactivateUserMemberships).toHaveBeenCalledWith(userId);
    expect(result.usuario.activo).toBe(false);
    expect(result.solicitud.estado).toBe('completada');
  });

  test('GET /api/governance/audit-logs bloquea con 403 a un analista y permite a un auditor miembro activo', async () => {
    const orgId = '10000000-0000-4000-8000-000000000020';
    const analistaToken = jwt.sign(
      { sub: '20000000-0000-4000-8000-000000000021', correo: 'an@o.ex', organizacion_id: orgId, rol: 'analista' },
      env.jwtSecret,
      { expiresIn: '1h' }
    );
    const auditorToken = jwt.sign(
      { sub: '20000000-0000-4000-8000-000000000022', correo: 'au@o.ex', organizacion_id: orgId, rol: 'auditor' },
      env.jwtSecret,
      { expiresIn: '1h' }
    );

    const resDenied = await request(app)
      .get('/api/governance/audit-logs')
      .set('Authorization', `Bearer ${analistaToken}`);
    expect(resDenied.status).toBe(403);

    db.query.mockResolvedValueOnce({ rows: [] });
    db.query.mockResolvedValueOnce({
      rows: [{ id: 'm-au', organizacion_id: orgId, usuario_id: '20000000-0000-4000-8000-000000000022', rol: 'auditor', activo: true }],
    });
    governanceModel.listAuditLogsByOrganization.mockResolvedValueOnce({
      items: [{ id: 'ev-1', accion: 'usuario_registrado', resultado: 'exito' }],
      total: 1,
      limit: 20,
      offset: 0,
    });

    const resAllowed = await request(app)
      .get('/api/governance/audit-logs')
      .set('Authorization', `Bearer ${auditorToken}`);
    expect(resAllowed.status).toBe(200);
    expect(resAllowed.body.items).toHaveLength(1);
  });
});
