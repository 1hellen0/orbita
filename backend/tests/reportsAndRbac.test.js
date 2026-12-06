process.env.NODE_ENV = 'test';

const jwt = require('jsonwebtoken');
const request = require('supertest');
const { env } = require('../src/config/env');
const reportChatService = require('../src/services/reportChatService');
const app = require('../src/app');

jest.mock('../src/models/reportChatModel');
jest.mock('../src/config/db', () => ({
  query: jest.fn(),
}));

const reportChatModel = require('../src/models/reportChatModel');

describe('Informes (chk_informes_fuente_por_tipo) y RBAC de escritura', () => {
  const orgId = '10000000-0000-4000-8000-000000000001';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('rechaza con 400 si un informe combina dos fuentes', async () => {
    await expect(
      reportChatService.createReport({
        organizacionId: orgId,
        creadoPor: '20000000-0000-4000-8000-000000000002',
        payload: {
          tipo: 'campana',
          titulo: 'Informe inválido',
          ruta_storage: 'private/informe.pdf',
          campana_id: '60000000-0000-4000-8000-000000000001',
          conversacion_id: '90000000-0000-4000-8000-000000000001',
        },
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(reportChatModel.createReport).not.toHaveBeenCalled();
  });

  test('rechaza con 400 si tipo analisis_chat no incluye conversacion_id', async () => {
    await expect(
      reportChatService.createReport({
        organizacionId: orgId,
        creadoPor: '20000000-0000-4000-8000-000000000002',
        payload: {
          tipo: 'analisis_chat',
          titulo: 'Informe chat sin conversación',
          ruta_storage: 'private/chat.pdf',
        },
      })
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  test('cliente y auditor reciben 403 en rutas de escritura operativa', async () => {
    const clienteToken = jwt.sign(
      { sub: '20000000-0000-4000-8000-000000000003', correo: 'c@o.ex', organizacion_id: orgId, rol: 'cliente' },
      env.jwtSecret,
      { expiresIn: '1h' }
    );
    const auditorToken = jwt.sign(
      { sub: '20000000-0000-4000-8000-000000000004', correo: 'a@o.ex', organizacion_id: orgId, rol: 'auditor' },
      env.jwtSecret,
      { expiresIn: '1h' }
    );

    const r1 = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ nombre: 'No permitida' });
    expect(r1.status).toBe(403);

    const r2 = await request(app)
      .post('/api/brands')
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ nombre: 'Marca no permitida' });
    expect(r2.status).toBe(403);

    const r3 = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ tipo: 'campana', titulo: 'T', ruta_storage: 'p/a.pdf' });
    expect(r3.status).toBe(403);
  });
});
