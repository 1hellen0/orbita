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

describe('CRUD completitud: Editar y Eliminar en Campañas, Tareas, Metas, Métricas, GEO e Informes', () => {
  const orgId = '10000000-0000-4000-8000-000000000001';
  const analystId = '20000000-0000-4000-8000-000000000002';
  const clientId = '20000000-0000-4000-8000-000000000003';
  const auditorId = '20000000-0000-4000-8000-000000000004';
  const campId = '30000000-0000-4000-8000-000000000010';
  const taskId = '40000000-0000-4000-8000-000000000010';
  const goalId = '50000000-0000-4000-8000-000000000010';
  const metricId = '60000000-0000-4000-8000-000000000010';
  const queryId = '70000000-0000-4000-8000-000000000010';
  const reportId = '80000000-0000-4000-8000-000000000010';

  function signFor(sub, rol) {
    return jwt.sign({ sub, correo: `${rol}@orbita.ex`, organizacion_id: orgId, rol }, env.jwtSecret, {
      expiresIn: '1h',
    });
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('analista edita y elimina campañas, tareas, metas, métricas, consultas GEO e informes', async () => {
    db.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        return { rows: [{ id: 'm2', organizacion_id: orgId, usuario_id: analystId, rol: 'analista', activo: true }] };
      }
      if (sql.includes('UPDATE campanas')) {
        return {
          rows: [
            {
              id: campId,
              nombre: 'Campaña Editada',
              objetivo: 'Nuevo objetivo',
              publico_objetivo: 'Pymes CR',
              presupuesto: '2500.00',
              estado: 'activa',
            },
          ],
        };
      }
      if (sql.includes('UPDATE tareas_campana')) {
        return { rows: [{ id: taskId, titulo: 'Tarea Editada', completada: true }] };
      }
      if (sql.includes('DELETE FROM tareas_campana')) {
        return { rows: [{ id: taskId }] };
      }
      if (sql.includes('UPDATE metas_campana')) {
        return { rows: [{ id: goalId, nombre_metrica: 'Leads', valor_objetivo: 120 }] };
      }
      if (sql.includes('INSERT INTO metricas_campana')) {
        return { rows: [{ id: metricId, nombre_metrica: 'Leads', valor: 45 }] };
      }
      if (sql.includes('DELETE FROM metas_campana')) {
        return { rows: [{ id: goalId }] };
      }
      if (sql.includes('DELETE FROM metricas_campana')) {
        return { rows: [{ id: metricId }] };
      }
      if (sql.includes('DELETE FROM consultas_geo')) {
        return { rows: [{ id: queryId }] };
      }
      if (sql.includes('DELETE FROM informes')) {
        return { rows: [{ id: reportId }] };
      }
      return { rows: [] };
    });

    mockClient.query.mockImplementation(async (sql) => {
      if (sql.includes('DELETE FROM campanas')) {
        return { rows: [{ id: campId, nombre: 'Campaña Editada' }] };
      }
      if (sql.includes('DELETE FROM consultas_geo')) {
        return { rows: [{ id: queryId }] };
      }
      return { rows: [] };
    });

    const token = signFor(analystId, 'analista');

    const rCampPatch = await request(app)
      .patch(`/api/campaigns/${campId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        nombre: 'Campaña Editada',
        objetivo: 'Nuevo objetivo',
        audiencia: 'Pymes CR',
        presupuesto_usd: 2500,
        fecha_inicio: '2026-12-01',
        fecha_fin: '2026-12-31',
        estado: 'activa',
      });
    expect(rCampPatch.status).toBe(200);
    expect(rCampPatch.body.nombre).toBe('Campaña Editada');

    const rTaskPatch = await request(app)
      .patch(`/api/campaigns/${campId}/tasks/${taskId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ titulo: 'Tarea Editada', completada: true });
    expect(rTaskPatch.status).toBe(200);
    expect(rTaskPatch.body.titulo).toBe('Tarea Editada');

    const rTaskDel = await request(app)
      .delete(`/api/campaigns/${campId}/tasks/${taskId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(rTaskDel.status).toBe(200);
    expect(rTaskDel.body.deleted).toBe(true);

    const rGoalPatch = await request(app)
      .patch(`/api/campaigns/${campId}/goals/${goalId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre_metrica: 'Leads', valor_objetivo: 120, valor_actual: 45 });
    expect(rGoalPatch.status).toBe(200);
    expect(rGoalPatch.body.valor_actual).toBe(45);

    const rGoalDel = await request(app)
      .delete(`/api/campaigns/${campId}/goals/${goalId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(rGoalDel.status).toBe(200);

    const rMetricDel = await request(app)
      .delete(`/api/campaigns/${campId}/metrics/${metricId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(rMetricDel.status).toBe(200);

    const rGeoDel = await request(app)
      .delete(`/api/geo/queries/${queryId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(rGeoDel.status).toBe(200);

    const rRepDel = await request(app)
      .delete(`/api/reports/${reportId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(rRepDel.status).toBe(200);

    const rCampDel = await request(app)
      .delete(`/api/campaigns/${campId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(rCampDel.status).toBe(200);
    expect(rCampDel.body.deleted).toBe(true);
  });

  test('cliente y auditor reciben 403 al intentar editar o eliminar entidades', async () => {
    db.query.mockImplementation(async (sql, params) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        const uid = params[0];
        const rol = uid === auditorId ? 'auditor' : 'cliente';
        return { rows: [{ id: 'm-ro', organizacion_id: orgId, usuario_id: uid, rol, activo: true }] };
      }
      return { rows: [] };
    });

    for (const [uid, rol] of [
      [clientId, 'cliente'],
      [auditorId, 'auditor'],
    ]) {
      const token = signFor(uid, rol);
      const resCampDel = await request(app)
        .delete(`/api/campaigns/${campId}`)
        .set('Authorization', `Bearer ${token}`);
      const resGoalPatch = await request(app)
        .patch(`/api/campaigns/${campId}/goals/${goalId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ valor_objetivo: 99 });
      const resGeoDel = await request(app)
        .delete(`/api/geo/queries/${queryId}`)
        .set('Authorization', `Bearer ${token}`);
      const resRepDel = await request(app)
        .delete(`/api/reports/${reportId}`)
        .set('Authorization', `Bearer ${token}`);

      expect(resCampDel.status).toBe(403);
      expect(resGoalPatch.status).toBe(403);
      expect(resGeoDel.status).toBe(403);
      expect(resRepDel.status).toBe(403);
    }
  });

  test('analista elimina marcas y competidores en /api/geo/brands/:id y /api/geo/competitors/:id y cliente/auditor reciben 403', async () => {
    const brandId = '90000000-0000-4000-8000-000000000010';
    const compId = '90000000-0000-4000-8000-000000000020';

    db.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        return { rows: [{ id: 'm2', organizacion_id: orgId, usuario_id: analystId, rol: 'analista', activo: true }] };
      }
      return { rows: [] };
    });

    mockClient.query.mockImplementation(async (sql) => {
      if (sql.includes('DELETE FROM marcas')) return { rows: [{ id: brandId }] };
      if (sql.includes('DELETE FROM competidores WHERE')) return { rows: [{ id: compId }] };
      return { rows: [] };
    });

    const analystToken = signFor(analystId, 'analista');
    const delBrand = await request(app)
      .delete(`/api/geo/brands/${brandId}`)
      .set('Authorization', `Bearer ${analystToken}`);
    expect(delBrand.status).toBe(200);
    expect(delBrand.body.deleted).toBe(true);

    const delComp = await request(app)
      .delete(`/api/geo/competitors/${compId}`)
      .set('Authorization', `Bearer ${analystToken}`);
    expect(delComp.status).toBe(200);
    expect(delComp.body.deleted).toBe(true);

    db.query.mockImplementation(async (sql, params) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        const uid = params[0];
        const rol = uid === auditorId ? 'auditor' : 'cliente';
        return { rows: [{ id: 'm-ro', organizacion_id: orgId, usuario_id: uid, rol, activo: true }] };
      }
      return { rows: [] };
    });

    for (const [uid, rol] of [
      [clientId, 'cliente'],
      [auditorId, 'auditor'],
    ]) {
      const token = signFor(uid, rol);
      const rB = await request(app).delete(`/api/geo/brands/${brandId}`).set('Authorization', `Bearer ${token}`);
      const rC = await request(app).delete(`/api/geo/competitors/${compId}`).set('Authorization', `Bearer ${token}`);
      expect(rB.status).toBe(403);
      expect(rC.status).toBe(403);
    }
  });

  test('analista elimina consulta GEO con respuestas, menciones y fuentes en transacción y responde 200', async () => {
    const executedSql = [];

    db.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        return { rows: [{ id: 'm2', organizacion_id: orgId, usuario_id: analystId, rol: 'analista', activo: true }] };
      }
      return { rows: [] };
    });

    mockClient.query.mockImplementation(async (sql) => {
      executedSql.push(sql.replace(/\s+/g, ' ').trim());
      if (sql.includes('DELETE FROM consultas_geo')) {
        return { rows: [{ id: queryId }] };
      }
      return { rows: [] };
    });

    const analystToken = signFor(analystId, 'analista');
    const res = await request(app)
      .delete(`/api/geo/queries/${queryId}`)
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deleted: true, id: queryId });
    expect(executedSql[0]).toBe('BEGIN');
    expect(executedSql.some((s) => s.includes('DELETE FROM menciones_geo'))).toBe(true);
    expect(executedSql.some((s) => s.includes('DELETE FROM fuentes_citadas_geo'))).toBe(true);
    expect(executedSql.some((s) => s.includes('DELETE FROM respuestas_geo'))).toBe(true);
    expect(executedSql.some((s) => s.includes('DELETE FROM consultas_geo'))).toBe(true);
    expect(executedSql[executedSql.length - 1]).toBe('COMMIT');
  });

  test('DELETE /api/chat/conversations/:id elimina mensajes e informes en transacción (200), devuelve 404 si no existe y 403 a auditor', async () => {
    const convId = '90000000-0000-4000-8000-000000000099';
    const executedSql = [];

    db.query.mockImplementation(async (sql, params) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion') && sql.includes('LIMIT 1')) {
        const uid = params[0];
        const rol = uid === auditorId ? 'auditor' : 'analista';
        return { rows: [{ id: 'm-chat', organizacion_id: orgId, usuario_id: uid, rol, activo: true }] };
      }
      if (sql.includes('FROM conversaciones')) {
        return params[1] === convId
          ? { rows: [{ id: convId, organizacion_id: orgId, usuario_id: analystId }] }
          : { rows: [] };
      }
      return { rows: [] };
    });

    mockClient.query.mockImplementation(async (sql) => {
      executedSql.push(sql.replace(/\s+/g, ' ').trim());
      if (sql.includes('DELETE FROM conversaciones')) {
        return { rows: [{ id: convId }] };
      }
      return { rows: [] };
    });

    const analystToken = signFor(analystId, 'analista');
    const delOk = await request(app)
      .delete(`/api/chat/conversations/${convId}`)
      .set('Authorization', `Bearer ${analystToken}`);

    expect(delOk.status).toBe(200);
    expect(delOk.body).toEqual({ deleted: true, id: convId });
    expect(executedSql[0]).toBe('BEGIN');
    expect(executedSql.some((s) => s.includes('DELETE FROM informes'))).toBe(true);
    expect(executedSql.some((s) => s.includes('DELETE FROM mensajes_chat'))).toBe(true);
    expect(executedSql.some((s) => s.includes('DELETE FROM conversaciones'))).toBe(true);
    expect(executedSql[executedSql.length - 1]).toBe('COMMIT');

    const delMissing = await request(app)
      .delete('/api/chat/conversations/90000000-0000-4000-8000-000000000000')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(delMissing.status).toBe(404);

    const auditorToken = signFor(auditorId, 'auditor');
    const delForbidden = await request(app)
      .delete(`/api/chat/conversations/${convId}`)
      .set('Authorization', `Bearer ${auditorToken}`);
    expect(delForbidden.status).toBe(403);
  });
});
