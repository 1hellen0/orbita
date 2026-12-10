process.env.NODE_ENV = 'test';

const jwt = require('jsonwebtoken');
const request = require('supertest');
const { env } = require('../src/config/env');

jest.mock('../src/config/db', () => ({ query: jest.fn(), getClient: jest.fn() }));
jest.mock('../src/models/agentModel');
jest.mock('../src/models/reportChatModel');
jest.mock('../src/services/integrations/tavilySearchClient');
jest.mock('../src/services/ai/aiProvider', () => ({
  getActiveProviderConfig: () => ({ provider: 'gemini', model: 'gemini-2.5-flash' }),
  generateStructured: jest.fn(),
}));

const db = require('../src/config/db');
const agentModel = require('../src/models/agentModel');
const reportChatModel = require('../src/models/reportChatModel');
const tavilySearchClient = require('../src/services/integrations/tavilySearchClient');
const aiProvider = require('../src/services/ai/aiProvider');
const marketTrendsAgent = require('../src/services/agents/marketTrendsAgent');
const app = require('../src/app');

const orgId = '10000000-0000-4000-8000-000000000001';
const userId = '20000000-0000-4000-8000-000000000002';
const conversacionId = '90000000-0000-4000-8000-000000000001';
const PREGUNTA = 'campaña publicitaria ishop iphone';

const resultadosTavily = {
  query: PREGUNTA,
  results: [
    { title: 'Lanzamiento iPhone 17 en iShop', url: 'https://ejemplo.com/ishop-iphone', description: 'Evento con financiación.' },
    { title: 'Campañas de iPhone', url: 'https://ejemplo.org/campanas-iphone', description: 'Tendencias de campañas.' },
    { title: 'Sin URL válida', url: 'ftp://no-web', description: 'Debe descartarse.' },
  ],
  total: 3,
};

describe('marketTrendsAgent: pregunta real, respuesta de texto y fuentes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    agentModel.createAiExecution.mockResolvedValue({ id: 'exec-1', estado: 'completada' });
    agentModel.createChatMessage.mockResolvedValueOnce({ id: 'msg-u' }).mockResolvedValueOnce({ id: 'msg-a' });
    tavilySearchClient.searchWeb.mockResolvedValue(resultadosTavily);
  });

  test('busca en Tavily con la pregunta real (sin perder marca ni producto) y devuelve respuesta no vacía con URLs reales', async () => {
    aiProvider.generateStructured.mockResolvedValueOnce({
      data: { resumen: 'iShop lanzó la campaña del iPhone 17 con financiación.', tendencias: [] },
      text: '{}',
    });

    const out = await marketTrendsAgent.execute({ organizacionId: orgId, usuarioId: userId, pregunta: PREGUNTA });

    expect(tavilySearchClient.searchWeb).toHaveBeenCalledWith(expect.objectContaining({ query: PREGUNTA }));
    expect(out.respuesta).toBe('iShop lanzó la campaña del iPhone 17 con financiación.');
    expect(out.fuentes_observadas.map((f) => f.url_fuente)).toEqual([
      'https://ejemplo.com/ishop-iphone',
      'https://ejemplo.org/campanas-iphone',
    ]);
    expect(out.sin_fuentes).toBe(false);
  });

  test('si la IA devuelve objetos en lugar de texto, nunca muestra [object Object] ni deja la respuesta vacía', async () => {
    aiProvider.generateStructured.mockResolvedValueOnce({
      data: {
        resumen: { texto: 'Resumen en objeto.' },
        tendencias: [{ titulo: { texto: 'Tendencia A' }, evidencia: ['dato 1', 'dato 2'], url_fuente: 'no-es-url' }],
      },
      text: '{}',
    });

    const out = await marketTrendsAgent.execute({ organizacionId: orgId, usuarioId: userId, pregunta: PREGUNTA });

    expect(out.respuesta).toBe('Resumen en objeto.');
    expect(JSON.stringify(out)).not.toContain('[object Object]');
    expect(out.interpretacion_ia.tendencias[0]).toEqual({
      titulo: 'Tendencia A',
      evidencia: 'dato 1; dato 2',
      url_fuente: null,
    });
  });

  test('un resumen largo de la IA no se corta a 500 caracteres', async () => {
    const resumenLargo = 'Dato de campaña verificado. '.repeat(60).trim(); // ~1700 caracteres
    aiProvider.generateStructured.mockResolvedValueOnce({
      data: { resumen: resumenLargo, tendencias: [] },
      text: '{}',
    });

    const out = await marketTrendsAgent.execute({ organizacionId: orgId, usuarioId: userId, pregunta: PREGUNTA });

    expect(out.respuesta).toBe(resumenLargo);
    expect(out.respuesta.length).toBeGreaterThan(500);
  });

  test('sin fuentes públicas no llama a la IA y devuelve un mensaje claro', async () => {
    tavilySearchClient.searchWeb.mockResolvedValueOnce({ query: PREGUNTA, results: [], total: 0 });

    const out = await marketTrendsAgent.execute({ organizacionId: orgId, usuarioId: userId, pregunta: PREGUNTA });

    expect(aiProvider.generateStructured).not.toHaveBeenCalled();
    expect(out.sin_fuentes).toBe(true);
    expect(out.respuesta).toMatch(/No encontré fuentes públicas/);
  });

  test('sin texto de pregunta responde 400', async () => {
    await expect(
      marketTrendsAgent.execute({ organizacionId: orgId, usuarioId: userId })
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(tavilySearchClient.searchWeb).not.toHaveBeenCalled();
  });
});

describe('POST /api/agents/market-trends con conversación', () => {
  const token = jwt.sign(
    { sub: userId, correo: 'analista.demo@orbita.example', organizacion_id: orgId, rol: 'analista' },
    env.jwtSecret,
    { expiresIn: '1h' }
  );

  beforeEach(() => {
    jest.clearAllMocks();
    db.query.mockImplementation(async (sql) => {
      if (/tokens_revocados/.test(sql)) return { rows: [] };
      return { rows: [{ id: 'm-1', organizacion_id: orgId, usuario_id: userId, rol: 'analista', activo: true }] };
    });
    agentModel.createAiExecution.mockResolvedValue({ id: 'exec-1', estado: 'completada' });
    tavilySearchClient.searchWeb.mockResolvedValue(resultadosTavily);
    aiProvider.generateStructured.mockResolvedValue({
      data: { resumen: 'Respuesta de prueba.', tendencias: [] },
      text: '{}',
    });
  });

  test('200 guarda pregunta y respuesta en mensajes_chat y devuelve la respuesta completa', async () => {
    reportChatModel.getConversationById.mockResolvedValueOnce({ id: conversacionId });
    agentModel.createChatMessage
      .mockResolvedValueOnce({ id: 'msg-u' })
      .mockResolvedValueOnce({ id: 'msg-a' });

    const res = await request(app)
      .post('/api/agents/market-trends')
      .set('Authorization', `Bearer ${token}`)
      .send({ pregunta: PREGUNTA, conversacion_id: conversacionId });

    expect(res.status).toBe(200);
    expect(res.body.respuesta).toBe('Respuesta de prueba.');
    expect(res.body.fuentes_observadas).toHaveLength(2);
    expect(res.body.mensaje_asistente_id).toBe('msg-a');
    const calls = agentModel.createChatMessage.mock.calls.map((c) => c[0]);
    expect(calls[0]).toMatchObject({ rol: 'usuario', contenido: PREGUNTA, conversacionId });
    expect(calls[1]).toMatchObject({ rol: 'asistente', contenido: 'Respuesta de prueba.', conversacionId });
  });

  test('conversación de otra organización o inexistente responde 404 sin ejecutar la IA', async () => {
    reportChatModel.getConversationById.mockResolvedValueOnce(null);

    const res = await request(app)
      .post('/api/agents/market-trends')
      .set('Authorization', `Bearer ${token}`)
      .send({ pregunta: PREGUNTA, conversacion_id: conversacionId });

    expect(res.status).toBe(404);
    expect(tavilySearchClient.searchWeb).not.toHaveBeenCalled();
    expect(agentModel.createChatMessage).not.toHaveBeenCalled();
  });
});
