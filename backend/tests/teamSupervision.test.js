process.env.NODE_ENV = 'test';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { env } = require('../src/config/env');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
}));
jest.mock('../src/services/ai/aiProvider', () => ({
  generateStructured: jest.fn(),
  generateText: jest.fn(),
  getActiveProviderConfig: jest.fn(() => ({ provider: 'deepseek', model: 'deepseek-chat' })),
}));
jest.mock('../src/models/agentModel', () => ({
  createAiExecution: jest.fn(),
  listAiExecutions: jest.fn(),
}));

const db = require('../src/config/db');
const aiProvider = require('../src/services/ai/aiProvider');
const agentModel = require('../src/models/agentModel');

describe('GET /api/campaigns/team-workload y POST /api/agents/team-supervision', () => {
  const orgId = '10000000-0000-4000-8000-000000000001';
  const adminId = '20000000-0000-4000-8000-000000000001';
  const auditorId = '20000000-0000-4000-8000-000000000004';
  const clienteId = '20000000-0000-4000-8000-000000000003';

  function signFor(sub, rol) {
    return jwt.sign({ sub, correo: `${rol}@orbita.ex`, organizacion_id: orgId, rol }, env.jwtSecret, {
      expiresIn: '1h',
    });
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('administrador obtiene 200 en GET /api/campaigns/team-workload con datos reales agregados', async () => {
    db.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        return { rows: [{ id: 'm1', organizacion_id: orgId, usuario_id: adminId, rol: 'administrador', activo: true }] };
      }
      if (sql.includes('JOIN usuarios u')) {
        return {
          rows: [
            { usuario_id: adminId, nombre: 'Admin Demo', correo: 'admin@orbita.ex', rol: 'administrador' },
          ],
        };
      }
      if (sql.includes('FROM campanas')) {
        return { rows: [{ id: 'c1', nombre: 'Campaña Demo', estado: 'activa', creada_por: adminId }] };
      }
      if (sql.includes('FROM tareas_campana')) {
        return {
          rows: [
            { id: 't1', campana_id: 'c1', asignada_a: adminId, titulo: 'Tarea 1', completada: true },
            { id: 't2', campana_id: 'c1', asignada_a: adminId, titulo: 'Tarea 2', completada: false },
          ],
        };
      }
      return { rows: [] };
    });

    const res = await request(app)
      .get('/api/campaigns/team-workload')
      .set('Authorization', `Bearer ${signFor(adminId, 'administrador')}`);

    expect(res.status).toBe(200);
    expect(res.body.total_miembros).toBe(1);
    expect(res.body.miembros[0].tareas).toEqual({
      pendientes: 1,
      en_progreso: 0,
      completadas: 1,
      total: 2,
    });
  });

  test('auditor y cliente reciben 403 en GET /api/campaigns/team-workload y POST /api/agents/team-supervision', async () => {
    db.query.mockImplementation(async (sql, params) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        const uid = params[0];
        const rol = uid === auditorId ? 'auditor' : 'cliente';
        return { rows: [{ id: 'm-x', organizacion_id: orgId, usuario_id: uid, rol, activo: true }] };
      }
      return { rows: [] };
    });

    const resAuditor = await request(app)
      .get('/api/campaigns/team-workload')
      .set('Authorization', `Bearer ${signFor(auditorId, 'auditor')}`);
    expect(resAuditor.status).toBe(403);

    const resCliente = await request(app)
      .post('/api/agents/team-supervision')
      .set('Authorization', `Bearer ${signFor(clienteId, 'cliente')}`)
      .send({});
    expect(resCliente.status).toBe(403);
  });

  test('administrador obtiene 200 en POST /api/agents/team-supervision con JSON estructurado', async () => {
    db.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        return { rows: [{ id: 'm1', organizacion_id: orgId, usuario_id: adminId, rol: 'administrador', activo: true }] };
      }
      if (sql.includes('JOIN usuarios u')) {
        return {
          rows: [{ usuario_id: adminId, nombre: 'Admin Demo', correo: 'admin@orbita.ex', rol: 'administrador' }],
        };
      }
      return { rows: [] };
    });

    aiProvider.generateStructured.mockResolvedValueOnce({
      provider: 'deepseek',
      model: 'deepseek-chat',
      text: '{}',
      data: {
        resumen_general: 'Carga balanceada.',
        carga_por_usuario: [{ nombre: 'Admin Demo', rol: 'administrador', estado_carga: 'normal', detalle: 'Sin sobrecarga' }],
        cuellos_de_botella: [],
        recomendaciones: ['Asignar tareas pendientes a analistas disponibles.'],
      },
      tokensEntrada: 50,
      tokensSalida: 40,
      latenciaMs: 300,
    });
    agentModel.createAiExecution.mockResolvedValueOnce({ id: 'exec-ts-1', estado: 'completada' });

    const res = await request(app)
      .post('/api/agents/team-supervision')
      .set('Authorization', `Bearer ${signFor(adminId, 'administrador')}`)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.resultado.revision_humana_requerida).toBe(true);
    expect(res.body.resultado.resumen_general).toBe('Carga balanceada.');
  });

  test('administrador obtiene 200 en GET /api/campaigns/team-activity ordenado por fecha descendente', async () => {
    db.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        return { rows: [{ id: 'm1', organizacion_id: orgId, usuario_id: adminId, rol: 'administrador', activo: true }] };
      }
      if (sql.includes('FROM campanas c')) {
        return {
          rows: [
            {
              campana_id: 'c1',
              campana_nombre: 'Lanzamiento Q4',
              estado: 'activa',
              fecha: '2026-12-10T10:00:00Z',
              usuario_nombre: 'Admin Demo',
              usuario_rol: 'administrador',
            },
          ],
        };
      }
      if (sql.includes('FROM tareas_campana t')) {
        return {
          rows: [
            {
              tarea_id: 't1',
              campana_id: 'c1',
              campana_nombre: 'Lanzamiento Q4',
              titulo: 'Revisar copy',
              completada: true,
              creada_en: '2026-12-10T11:00:00Z',
              completada_en: '2026-12-10T15:00:00Z',
              usuario_nombre: 'Ana Analista',
              usuario_rol: 'analista',
            },
          ],
        };
      }
      if (sql.includes('FROM ejecuciones_ia e')) {
        return {
          rows: [
            {
              ejecucion_id: 'e1',
              agente: 'campaign_monitor',
              estado: 'completada',
              fecha: '2026-12-10T16:00:00Z',
              campana_id: 'c1',
              campana_nombre: 'Lanzamiento Q4',
              usuario_nombre: 'Admin Demo',
              usuario_rol: 'administrador',
            },
          ],
        };
      }
      if (sql.includes('FROM analisis_campana a')) {
        return { rows: [] };
      }
      if (sql.includes('FROM eventos_auditoria ev')) {
        return { rows: [] };
      }
      return { rows: [] };
    });

    const res = await request(app)
      .get('/api/campaigns/team-activity')
      .set('Authorization', `Bearer ${signFor(adminId, 'administrador')}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.actividad)).toBe(true);
    expect(res.body.actividad).toHaveLength(4);
    expect(res.body.actividad[0].tipo).toBe('ia');
    expect(res.body.actividad[1].tipo).toBe('tarea_completada');
    expect(res.body.actividad[2].tipo).toBe('tarea');
    expect(res.body.actividad[3].tipo).toBe('campana');
  });

  test('roles distintos de administrador reciben 403 en GET /api/campaigns/team-activity', async () => {
    db.query.mockImplementation(async (sql, params) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        const uid = params[0];
        const rol = uid === auditorId ? 'auditor' : 'analista';
        return { rows: [{ id: 'm-x', organizacion_id: orgId, usuario_id: uid, rol, activo: true }] };
      }
      return { rows: [] };
    });

    const resAuditor = await request(app)
      .get('/api/campaigns/team-activity')
      .set('Authorization', `Bearer ${signFor(auditorId, 'auditor')}`);
    expect(resAuditor.status).toBe(403);

    const resAnalista = await request(app)
      .get('/api/campaigns/team-activity')
      .set('Authorization', `Bearer ${signFor(clienteId, 'analista')}`);
    expect(resAnalista.status).toBe(403);
  });

  test('GET /api/campaigns/team-activity reenvía el filtro campanaId a las consultas SQL', async () => {
    const campId = '30000000-0000-4000-8000-000000000099';
    const capturedParams = [];

    db.query.mockImplementation(async (sql, params) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        return { rows: [{ id: 'm1', organizacion_id: orgId, usuario_id: adminId, rol: 'administrador', activo: true }] };
      }
      if (sql.includes('FROM campanas c') || sql.includes('FROM tareas_campana t')) {
        capturedParams.push(params);
      }
      return { rows: [] };
    });

    const res = await request(app)
      .get(`/api/campaigns/team-activity?campanaId=${campId}`)
      .set('Authorization', `Bearer ${signFor(adminId, 'administrador')}`);

    expect(res.status).toBe(200);
    expect(res.body.actividad).toEqual([]);
    expect(capturedParams.length).toBeGreaterThanOrEqual(2);
    expect(capturedParams.every((p) => p.includes(campId))).toBe(true);
  });
});
