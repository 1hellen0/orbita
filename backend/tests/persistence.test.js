process.env.NODE_ENV = 'test';

const jwt = require('jsonwebtoken');
const request = require('supertest');
const { env } = require('../src/config/env');

jest.mock('../src/config/db', () => ({ query: jest.fn(), getClient: jest.fn() }));
jest.mock('../src/models/agentModel');
jest.mock('../src/models/reportChatModel');
jest.mock('../src/services/ai/aiProvider', () => ({
  getActiveProviderConfig: () => ({ provider: 'gemini', model: 'gemini-2.5-flash' }),
}));

const db = require('../src/config/db');
const agentModel = require('../src/models/agentModel');
const reportChatModel = require('../src/models/reportChatModel');
const { runAgent } = require('../src/services/ai/agentRunner');
const campaignModel = require('../src/models/campaignModel');
const app = require('../src/app');

const orgId = '10000000-0000-4000-8000-000000000001';
const userId = '20000000-0000-4000-8000-000000000002';
const conversacionId = '90000000-0000-4000-8000-000000000001';

describe('Persistencia: resultado_json de ejecuciones_ia (agentRunner)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    agentModel.createAiExecution.mockResolvedValue({ id: 'exec-1', estado: 'completada' });
    agentModel.updateAiExecutionResult.mockResolvedValue(undefined);
  });

  test('guarda la salida estructurada sin aiMeta ni funciones', async () => {
    const out = await runAgent({
      organizacionId: orgId,
      usuarioId: userId,
      agente: 'team_supervision',
      params: { totalMiembros: 2 },
      executor: async () => ({
        aiMeta: { provider: 'gemini', model: 'gemini-2.5-flash', latenciaMs: 12, text: 'crudo' },
        resultado: { resumen_general: 'OK', cuellos_de_botella: ['a'] },
        afterExecution: undefined,
      }),
    });

    const args = agentModel.createAiExecution.mock.calls[0][0];
    expect(args.estado).toBe('completada');
    expect(args.resultadoJson).toEqual({ resultado: { resumen_general: 'OK', cuellos_de_botella: ['a'] } });
    expect(JSON.stringify(args.resultadoJson)).not.toContain('crudo');
    expect(out.execution.id).toBe('exec-1');
  });

  test('si el agente persiste además su resultado, combina ambas salidas en resultado_json', async () => {
    agentModel.createCampaignAnalysis = jest.fn();
    await runAgent({
      organizacionId: orgId,
      usuarioId: userId,
      agente: 'strategy_advisor',
      params: { campana_id: 'c1' },
      executor: async () => ({
        aiMeta: { provider: 'gemini', model: 'gemini-2.5-flash' },
        resultado: { resumen: 'contingencia' },
        afterExecution: async () => ({ analisis: { id: 'an-1', tipo: 'contingencia' } }),
      }),
    });

    expect(agentModel.updateAiExecutionResult).toHaveBeenCalledWith('exec-1', {
      resultado: { resumen: 'contingencia' },
      analisis: { id: 'an-1', tipo: 'contingencia' },
    });
  });

  test('en error no guarda resultado_json', async () => {
    await expect(
      runAgent({
        organizacionId: orgId,
        usuarioId: userId,
        agente: 'audience_analyst',
        params: {},
        executor: async () => {
          throw new Error('proveedor caído');
        },
      })
    ).rejects.toThrow('proveedor caído');

    const args = agentModel.createAiExecution.mock.calls[0][0];
    expect(args.estado).toBe('error');
    expect(args.resultadoJson).toBeUndefined();
  });
});

describe('Persistencia: commitPilotTransaction (canales, pieza visual y resumen)', () => {
  let client;

  beforeEach(() => {
    jest.clearAllMocks();
    client = {
      query: jest.fn(async (sql) => {
        if (/^\s*(BEGIN|COMMIT|ROLLBACK)/.test(sql)) return { rows: [] };
        if (sql.includes('INSERT INTO campanas')) return { rows: [{ id: 'camp-1', nombre: 'Piloto' }] };
        if (sql.includes('INSERT INTO canales_campana')) return { rows: [{ id: 'ch', canal: 'x' }] };
        if (sql.includes('INSERT INTO analisis_campana')) return { rows: [{ id: 'an-1', tipo: 'piloto_visual' }] };
        return { rows: [{ id: 'row-1' }] };
      }),
      release: jest.fn(),
    };
    db.getClient.mockResolvedValue(client);
  });

  test('inserta canales sin duplicar, pieza visual y resumen dentro de BEGIN/COMMIT', async () => {
    const result = await campaignModel.commitPilotTransaction({
      organizacionId: orgId,
      creadaPor: userId,
      campaignInput: { nombre: 'Piloto Demo', objetivo: 'Visibilidad' },
      goalsInput: [],
      tasksInput: [],
      geoQueriesInput: [],
      canalesInput: ['Instagram', ' Instagram ', 'LinkedIn', ''],
      piezaVisualInput: { formato: 'Carrusel 4:5', titular_principal: 'Hola', paleta_colores: ['#06392C'] },
      resumenPilotoInput: { titulo: 'Piloto Demo', propuesta_valor: 'Valor claro' },
    });

    const sqls = client.query.mock.calls.map((c) => c[0]);
    expect(sqls[0]).toMatch(/BEGIN/);
    expect(sqls[sqls.length - 1]).toMatch(/COMMIT/);

    const canalInserts = client.query.mock.calls.filter((c) => c[0].includes('INSERT INTO canales_campana'));
    expect(canalInserts.map((c) => c[1][2])).toEqual(['Instagram', 'LinkedIn']);

    const analisisCall = client.query.mock.calls.find((c) => c[0].includes('INSERT INTO analisis_campana'));
    expect(analisisCall[1][0]).toBe(orgId);
    expect(analisisCall[1][1]).toBe('camp-1');
    expect(analisisCall[1][2]).toBe('Valor claro');
    const recomendaciones = JSON.parse(analisisCall[1][3]);
    expect(recomendaciones.pieza_visual.titular_principal).toBe('Hola');
    expect(recomendaciones.canales).toEqual(['Instagram', 'LinkedIn']);

    expect(result.channels).toHaveLength(2);
    expect(result.analysis.id).toBe('an-1');
    expect(client.release).toHaveBeenCalled();
  });

  test('si falla la inserción del análisis, hace ROLLBACK y no deja campaña a medias', async () => {
    client.query.mockImplementation(async (sql) => {
      if (/^\s*(BEGIN|ROLLBACK)/.test(sql)) return { rows: [] };
      if (sql.includes('INSERT INTO campanas')) return { rows: [{ id: 'camp-1' }] };
      if (sql.includes('INSERT INTO analisis_campana')) throw new Error('fallo de esquema');
      return { rows: [{ id: 'row-1' }] };
    });

    await expect(
      campaignModel.commitPilotTransaction({
        organizacionId: orgId,
        creadaPor: userId,
        campaignInput: { nombre: 'Piloto' },
        canalesInput: ['Blog'],
        piezaVisualInput: { titular_principal: 'x' },
      })
    ).rejects.toThrow('fallo de esquema');

    const sqls = client.query.mock.calls.map((c) => c[0]);
    expect(sqls.some((s) => /ROLLBACK/.test(s))).toBe(true);
    expect(sqls.some((s) => /COMMIT/.test(s))).toBe(false);
  });
});

describe('Persistencia: POST /api/reports para informes de chat', () => {
  const token = jwt.sign(
    { sub: userId, correo: 'analista.demo@orbita.example', organizacion_id: orgId, rol: 'analista' },
    env.jwtSecret,
    { expiresIn: '1h' }
  );

  beforeEach(() => {
    jest.clearAllMocks();
    // authJwt: el token no está revocado. requireOrgMembership: membresía activa.
    db.query.mockImplementation(async (sql) => {
      if (/tokens_revocados/.test(sql)) return { rows: [] };
      return {
        rows: [{ id: 'm-1', organizacion_id: orgId, usuario_id: userId, rol: 'analista', activo: true }],
      };
    });
    reportChatModel.createReport.mockImplementation(async (args) => ({
      id: 'inf-1',
      tipo: args.tipo,
      conversacion_id: args.conversacionId,
      campana_id: args.campanaId,
      titulo: args.titulo,
      ruta_storage: args.rutaStorage,
      formato: args.formato,
      resumen: args.resumen,
    }));
  });

  test('responde 201 y persiste tipo analisis_chat con conversacion_id, resumen y ruta lógica', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${token}`)
      .send({
        tipo: 'analisis_chat',
        titulo: 'Informe desde chat · 10/12/2026',
        resumen: 'Conclusión del asistente.',
        conversacion_id: conversacionId,
      });

    expect(res.status).toBe(201);
    expect(res.body.resumen).toBe('Conclusión del asistente.');
    const args = reportChatModel.createReport.mock.calls[0][0];
    expect(args.tipo).toBe('analisis_chat');
    expect(args.conversacionId).toBe(conversacionId);
    expect(args.campanaId).toBeNull();
    expect(args.rutaStorage).toBe(`informe://analisis_chat/${conversacionId}`);
    expect(args.formato).toBe('texto');
  });

  test('rechaza con 400 un informe de chat sin conversacion_id', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${token}`)
      .send({ tipo: 'analisis_chat', titulo: 'Sin conversación', resumen: 'x' });

    expect(res.status).toBe(400);
    expect(reportChatModel.createReport).not.toHaveBeenCalled();
  });
});
