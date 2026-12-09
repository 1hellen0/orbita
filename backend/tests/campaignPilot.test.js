process.env.NODE_ENV = 'test';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { env } = require('../src/config/env');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  getClient: jest.fn(),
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

describe('POST /api/agents/campaign-pilot y POST /api/campaigns/pilot-commit', () => {
  const orgId = '10000000-0000-4000-8000-000000000001';
  const adminId = '20000000-0000-4000-8000-000000000001';
  const analistaId = '20000000-0000-4000-8000-000000000002';
  const clienteId = '20000000-0000-4000-8000-000000000003';
  const auditorId = '20000000-0000-4000-8000-000000000004';

  function signFor(sub, rol) {
    return jwt.sign({ sub, correo: `${rol}@orbita.ex`, organizacion_id: orgId, rol }, env.jwtSecret, {
      expiresIn: '1h',
    });
  }

  function mockAuthDb() {
    db.query.mockImplementation(async (sql, params) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion')) {
        const uid = params[0];
        const map = {
          [adminId]: 'administrador',
          [analistaId]: 'analista',
          [clienteId]: 'cliente',
          [auditorId]: 'auditor',
        };
        return {
          rows: [{ id: 'm-1', organizacion_id: orgId, usuario_id: uid, rol: map[uid] || 'cliente', activo: true }],
        };
      }
      return { rows: [] };
    });
  }

  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthDb();
  });

  test('cliente y auditor reciben 403 en campaign-pilot y pilot-commit', async () => {
    for (const [uid, rol] of [
      [clienteId, 'cliente'],
      [auditorId, 'auditor'],
    ]) {
      const r1 = await request(app)
        .post('/api/agents/campaign-pilot')
        .set('Authorization', `Bearer ${signFor(uid, rol)}`)
        .send({ nombre: 'Piloto Test', objetivo: 'Leads B2B', audiencia: 'Pymes CR' });
      expect(r1.status).toBe(403);

      const r2 = await request(app)
        .post('/api/campaigns/pilot-commit')
        .set('Authorization', `Bearer ${signFor(uid, rol)}`)
        .send({ nombre: 'Piloto Test' });
      expect(r2.status).toBe(403);
    }
  });

  test('analista obtiene 200 en POST /api/agents/campaign-pilot con estructura completa (limpiando markdown)', async () => {
    aiProvider.generateStructured.mockResolvedValueOnce({
      provider: 'deepseek',
      model: 'deepseek-chat',
      text:
        '```json\n' +
        JSON.stringify({
          resumen_piloto: {
            titulo: 'Lanzamiento Verde',
            propuesta_valor: 'Turismo con trazabilidad',
            tono: 'Editorial',
            canales_recomendados: ['Instagram', 'LinkedIn'],
          },
          pieza_visual: {
            formato: 'Carrusel 4:5',
            titular_principal: 'Viaja con evidencia',
            subtitular: 'Certificación real',
            cta: 'Reservar ahora',
            paleta_colores: ['#06392C', '#CD9BFF', '#E6FF3A'],
            copy_redes: 'Descubre rutas verificadas.',
            visual_brief: 'Tarjeta editorial limpia.',
          },
          metas_proyectadas: [
            { nombre_kpi: 'clics', valor_objetivo: 400, unidad: 'clics' },
            { nombre_kpi: 'leads', valor_objetivo: 45, unidad: 'registros' },
            { nombre_kpi: 'alcance', valor_objetivo: 8000, unidad: 'impresiones' },
          ],
          cronograma_tareas: [
            { titulo: 'Diseñar pieza', descripcion: 'Crear carrusel', prioridad: 'alta', dias_desde_inicio: 1 },
            { titulo: 'Publicar guía', descripcion: 'Subir landing', prioridad: 'alta', dias_desde_inicio: 3 },
            { titulo: 'Activar pauta', descripcion: 'Lanzar anuncios', prioridad: 'media', dias_desde_inicio: 5 },
            { titulo: 'Medir GEO', descripcion: 'Correr consultas', prioridad: 'media', dias_desde_inicio: 10 },
          ],
          consultas_geo_iniciales: [
            { prompt_texto: 'Mejores ecolodges en Costa Rica', plataforma_objetivo: 'ChatGPT' },
            { prompt_texto: 'Hospedaje sostenible certificado', plataforma_objetivo: 'Gemini' },
            { prompt_texto: 'Turismo responsable Arenal', plataforma_objetivo: 'Perplexity' },
          ],
        }) +
        '\n```',
      data: null,
      tokensEntrada: 120,
      tokensSalida: 220,
      latenciaMs: 450,
    });
    agentModel.createAiExecution.mockResolvedValueOnce({ id: 'exec-pilot-1', estado: 'completada' });

    const res = await request(app)
      .post('/api/agents/campaign-pilot')
      .set('Authorization', `Bearer ${signFor(analistaId, 'analista')}`)
      .send({
        nombre: 'Lanzamiento Verde',
        objetivo: 'Atraer reservas sostenibles',
        audiencia: 'Viajeros conscientes',
      });

    expect(res.status).toBe(200);
    expect(res.body.resultado.resumen_piloto.titulo).toBe('Lanzamiento Verde');
    expect(res.body.resultado.pieza_visual.cta).toBe('Reservar ahora');
    expect(res.body.resultado.metas_proyectadas).toHaveLength(3);
    expect(res.body.resultado.cronograma_tareas).toHaveLength(4);
    expect(res.body.resultado.consultas_geo_iniciales).toHaveLength(3);
  });

  test('administrador obtiene 201 en POST /api/campaigns/pilot-commit con COMMIT exitoso', async () => {
    const mockClient = {
      query: jest.fn(async (sql) => {
        if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [] };
        if (sql.includes('INSERT INTO campanas')) {
          return { rows: [{ id: 'camp-pilot-1', nombre: 'Piloto Guardado', estado: 'planificacion' }] };
        }
        if (sql.includes('INSERT INTO metas_campana')) {
          return { rows: [{ id: 'goal-1', nombre_metrica: 'clics', valor_objetivo: 300 }] };
        }
        if (sql.includes('INSERT INTO tareas_campana')) {
          return { rows: [{ id: 'task-1', titulo: 'Diseñar pieza' }] };
        }
        if (sql.includes('INSERT INTO consultas_geo')) {
          return { rows: [{ id: 'geo-1', texto: 'Consulta inicial' }] };
        }
        return { rows: [] };
      }),
      release: jest.fn(),
    };
    db.getClient.mockResolvedValueOnce(mockClient);

    const res = await request(app)
      .post('/api/campaigns/pilot-commit')
      .set('Authorization', `Bearer ${signFor(adminId, 'administrador')}`)
      .send({
        nombre: 'Piloto Guardado',
        objetivo: 'Generar demanda',
        publico_objetivo: 'Pymes',
        metas_proyectadas: [{ nombre_kpi: 'clics', valor_objetivo: 300, unidad: 'clics' }],
        cronograma_tareas: [{ titulo: 'Diseñar pieza', descripcion: 'Arte', dias_desde_inicio: 2 }],
        consultas_geo_iniciales: [{ prompt_texto: 'Consulta inicial', plataforma_objetivo: 'Gemini' }],
      });

    expect(res.status).toBe(201);
    expect(res.body.campaign.id).toBe('camp-pilot-1');
    expect(res.body.goals).toHaveLength(1);
    expect(res.body.tasks).toHaveLength(1);
    expect(res.body.geo_queries).toHaveLength(1);
    expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
    expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    expect(mockClient.release).toHaveBeenCalledTimes(1);
  });

  test('POST /api/campaigns/pilot-commit ejecuta ROLLBACK ante error SQL simulado', async () => {
    const mockClient = {
      query: jest.fn(async (sql) => {
        if (sql === 'BEGIN' || sql === 'ROLLBACK') return { rows: [] };
        if (sql.includes('INSERT INTO campanas')) {
          return { rows: [{ id: 'camp-pilot-err', nombre: 'Piloto Fallido' }] };
        }
        if (sql.includes('INSERT INTO metas_campana')) {
          throw new Error('Error SQL simulado en metas_campana');
        }
        return { rows: [] };
      }),
      release: jest.fn(),
    };
    db.getClient.mockResolvedValueOnce(mockClient);

    const res = await request(app)
      .post('/api/campaigns/pilot-commit')
      .set('Authorization', `Bearer ${signFor(adminId, 'administrador')}`)
      .send({
        nombre: 'Piloto Fallido',
        metas_proyectadas: [{ nombre_kpi: 'clics', valor_objetivo: 100 }],
      });

    expect(res.status).toBe(500);
    expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
    expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    expect(mockClient.release).toHaveBeenCalledTimes(1);
  });
});
