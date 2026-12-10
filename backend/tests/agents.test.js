process.env.NODE_ENV = 'test';

const jwt = require('jsonwebtoken');
const request = require('supertest');
const { env } = require('../src/config/env');
const app = require('../src/app');

jest.mock('../src/services/ai/aiProvider');
jest.mock('../src/services/integrations/tavilySearchClient');
jest.mock('../src/models/agentModel');
jest.mock('../src/models/campaignModel');
jest.mock('../src/models/catalogModel');
jest.mock('../src/models/reportChatModel');
jest.mock('../src/services/geoService');
jest.mock('../src/config/db', () => ({ query: jest.fn() }));

const aiProvider = require('../src/services/ai/aiProvider');
const tavilySearchClient = require('../src/services/integrations/tavilySearchClient');
const agentModel = require('../src/models/agentModel');
const campaignModel = require('../src/models/campaignModel');
const catalogModel = require('../src/models/catalogModel');
const reportChatModel = require('../src/models/reportChatModel');
const geoService = require('../src/services/geoService');

const marketTrendsAgent = require('../src/services/agents/marketTrendsAgent');
const audienceAgent = require('../src/services/agents/audienceAgent');
const competitiveIntelAgent = require('../src/services/agents/competitiveIntelAgent');
const geoObserverAgent = require('../src/services/agents/geoObserverAgent');
const mentionsEvidenceAgent = require('../src/services/agents/mentionsEvidenceAgent');
const campaignMonitorAgent = require('../src/services/agents/campaignMonitorAgent');
const conversationalHistoryAgent = require('../src/services/agents/conversationalHistoryAgent');
const strategyAdvisorAgent = require('../src/services/agents/strategyAdvisorAgent');

describe('Los 8 agentes especializados y RBAC', () => {
  const orgId = '10000000-0000-4000-8000-000000000001';
  const userId = '20000000-0000-4000-8000-000000000002';
  const campId = '60000000-0000-4000-8000-000000000001';

  beforeEach(() => {
    jest.clearAllMocks();
    agentModel.createAiExecution.mockResolvedValue({ id: 'exec-1', estado: 'completada' });
    aiProvider.getActiveProviderConfig.mockReturnValue({ provider: 'gemini', model: 'gemini-2.5-flash' });
  });

  test('Agente 1 (marketTrends) y Agente 2 (audience) devuelven resultados estructurados con revisión humana', async () => {
    tavilySearchClient.searchWeb.mockResolvedValueOnce({
      query: 'SaaS',
      results: [
        { title: 'Nota', url: 'https://example.org/n1', description: 'Dato real' },
      ],
      total: 1,
    });
    aiProvider.generateStructured.mockResolvedValueOnce({
      data: { resumen: 'Tendencia', tendencias: [{ titulo: 'T1', url_fuente: 'https://example.org/n1' }] },
      provider: 'gemini',
      model: 'gemini-2.5-flash',
    });

    const r1 = await marketTrendsAgent.execute({ organizacionId: orgId, usuarioId: userId, sector: 'SaaS' });
    expect(r1.fuentes_observadas[0].url_fuente).toBe('https://example.org/n1');
    expect(r1.revision_humana_requerida).toBe(true);

    campaignModel.getCampaignById.mockResolvedValueOnce({ id: campId, nombre: 'C1', publico_objetivo: 'Pymes' });
    aiProvider.generateStructured.mockResolvedValueOnce({
      data: { segmentos: ['Pymes'], preguntas_geo_sugeridas: ['¿Mejor SaaS?'] },
      provider: 'gemini',
      model: 'gemini-2.5-flash',
    });

    const r2 = await audienceAgent.execute({ organizacionId: orgId, usuarioId: userId, campanaId: campId });
    expect(r2.analisis_audiencia.segmentos).toContain('Pymes');
  });

  test('Agente 3 (competitiveIntel) separa resumen_observado con url_fuente de interpretacion_ia', async () => {
    catalogModel.listCompetitors.mockResolvedValueOnce([{ id: 'c1', nombre: 'Alfa' }]);
    tavilySearchClient.searchWeb.mockResolvedValueOnce({
      query: 'promos B2B Alfa',
      results: [
        { title: 'Anuncio Alfa', url: 'https://alfa.example/promo', description: '20% descuento' },
      ],
      total: 1,
    });
    aiProvider.generateStructured.mockResolvedValueOnce({
      data: { interpretaciones: [{ url_fuente: 'https://alfa.example/promo', interpretacion_ia: 'Enfoque en precio', canal: 'web' }] },
      provider: 'gemini',
      model: 'gemini-2.5-flash',
    });
    agentModel.createCompetitorSearch.mockResolvedValueOnce({ id: 'busq-1' });
    agentModel.createCompetitorFinding.mockResolvedValueOnce({
      id: 'hal-1',
      resumen_observado: '20% descuento',
      interpretacion_ia: 'Enfoque en precio',
      url_fuente: 'https://alfa.example/promo',
    });

    const r3 = await competitiveIntelAgent.execute({ organizacionId: orgId, usuarioId: userId, consulta: 'promos B2B' });
    expect(r3.hallazgos[0].resumen_observado).toBe('20% descuento');
    expect(r3.hallazgos[0].interpretacion_ia).toBe('Enfoque en precio');
  });

  test('Agente 4 (geoObserver) guarda respuesta_cruda y Agente 5 (mentionsEvidence) maneja sin_fuente: true', async () => {
    agentModel.getGeoQueryById.mockResolvedValueOnce({ id: 'q1', texto: '¿Mejor herramienta?' });
    aiProvider.generateText.mockResolvedValueOnce({
      text: 'Marca Demo Órbita destaca por su trazabilidad.',
      provider: 'gemini',
      model: 'gemini-2.5-flash',
    });
    agentModel.createGeoResponse.mockResolvedValueOnce({
      id: 'resp-1',
      respuesta_cruda: 'Marca Demo Órbita destaca por su trazabilidad.',
    });

    const r4 = await geoObserverAgent.execute({ organizacionId: orgId, usuarioId: userId, consultaId: 'q1' });
    expect(r4.respuesta.respuesta_cruda).toContain('Marca Demo Órbita');

    agentModel.getGeoResponseById.mockResolvedValueOnce({
      id: 'resp-1',
      respuesta_cruda: 'Marca Demo Órbita destaca por su trazabilidad.',
    });
    catalogModel.listBrands.mockResolvedValueOnce([{ id: 'b1', nombre: 'Marca Demo Órbita' }]);
    catalogModel.listCompetitors.mockResolvedValueOnce([]);
    aiProvider.generateStructured.mockResolvedValueOnce({
      data: {
        menciones: [
          { es_marca_propia: true, marca_id: 'b1', prominencia: 'recomendada', tono: 'positivo', fragmento_evidencia: 'Marca Demo Órbita destaca', confianza: 0.91 },
        ],
        fuentes: [],
      },
      provider: 'gemini',
      model: 'gemini-2.5-flash',
    });
    agentModel.createGeoMention.mockResolvedValueOnce({ id: 'men-1', prominencia: 'recomendada' });
    agentModel.createGeoSource.mockResolvedValueOnce({ id: 'src-1', sin_fuente: true, url_fuente: null });

    const r5 = await mentionsEvidenceAgent.execute({ organizacionId: orgId, usuarioId: userId, respuestaId: 'resp-1' });
    expect(r5.menciones).toHaveLength(1);
    expect(agentModel.createGeoSource).toHaveBeenCalledWith(expect.objectContaining({ sinFuente: true }));
    expect(r5.fuentes[0].sin_fuente).toBe(true);
  });

  test('Agente 6 (campaignMonitor), Agente 7 (conversationalHistory con contexto_utilizado) y Agente 8 (strategyAdvisor)', async () => {
    campaignModel.getCampaignById.mockResolvedValue({ id: campId, nombre: 'Campaña Q1' });
    campaignModel.listGoals.mockResolvedValue([{ nombre_metrica: 'clics', valor_objetivo: 1000, umbral_desviacion_pct: 10 }]);
    campaignModel.listMetrics.mockResolvedValue([{ nombre_metrica: 'clics', valor: 700 }]);
    campaignModel.listAlertsByCampaign.mockResolvedValue([]);
    aiProvider.generateStructured.mockResolvedValueOnce({
      data: { estado_salud: 'alerta', diagnostico: 'Clics 30% bajo meta' },
      provider: 'gemini',
      model: 'gemini-2.5-flash',
    });

    const r6 = await campaignMonitorAgent.execute({ organizacionId: orgId, usuarioId: userId, campanaId: campId });
    expect(r6.desviaciones_calculadas[0].calculo.desviacion_pct).toBe(30);

    reportChatModel.getConversationById.mockResolvedValueOnce({ id: 'conv-1', usuario_id: userId });
    campaignModel.listCampaigns.mockResolvedValueOnce([{ id: campId, nombre: 'Campaña Q1', estado: 'activa' }]);
    agentModel.listRecentFindings.mockResolvedValue([{ id: 'h1', titulo: 'H1', url_fuente: 'https://a.ex' }]);
    agentModel.createChatMessage
      .mockResolvedValueOnce({ id: 'msg-u', rol: 'usuario', contenido: '¿Cómo va Q1?' })
      .mockResolvedValueOnce({ id: 'msg-a', rol: 'asistente', contenido: 'Basado en Campaña Q1...', contexto_utilizado: { campanas_consultadas: [{ id: campId }] } });
    aiProvider.generateText.mockResolvedValueOnce({
      text: 'Basado en Campaña Q1...',
      provider: 'gemini',
      model: 'gemini-2.5-flash',
    });

    const r7 = await conversationalHistoryAgent.execute({
      organizacionId: orgId,
      usuarioId: userId,
      rol: 'analista',
      conversacionId: 'conv-1',
      contenido: '¿Cómo va Q1?',
    });
    expect(agentModel.createChatMessage).toHaveBeenCalledWith(
      expect.objectContaining({ rol: 'asistente', contextoUtilizado: expect.any(Object) })
    );
    expect(r7.mensaje_asistente.contexto_utilizado).toBeDefined();

    geoService.getEchoMap.mockResolvedValueOnce({ summary: { total_consultas: 2 } });
    aiProvider.generateStructured.mockResolvedValueOnce({
      data: { resumen: 'Plan contingencia', recomendaciones: [{ prioridad: 'alta', accion: 'Ajustar anuncio' }] },
      provider: 'gemini',
      model: 'gemini-2.5-flash',
    });
    agentModel.createCampaignAnalysis.mockResolvedValueOnce({ id: 'an-1', tipo: 'contingencia' });

    const r8 = await strategyAdvisorAgent.execute({ organizacionId: orgId, usuarioId: userId, campanaId: campId });
    expect(r8.analisis.tipo).toBe('contingencia');
    expect(r8.revision_humana_requerida).toBe(true);
  });

  test('RBAC: auditor recibe 403 en POST de agentes y en POST de mensajes de chat', async () => {
    const auditorToken = jwt.sign(
      { sub: '20000000-0000-4000-8000-000000000004', correo: 'aud@o.ex', organizacion_id: orgId, rol: 'auditor' },
      env.jwtSecret,
      { expiresIn: '1h' }
    );

    const res1 = await request(app)
      .post('/api/agents/market-trends')
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ sector: 'SaaS' });
    expect(res1.status).toBe(403);

    const res2 = await request(app)
      .post('/api/conversations/90000000-0000-4000-8000-000000000001/messages')
      .set('Authorization', `Bearer ${auditorToken}`)
      .send({ contenido: 'Hola' });
    expect(res2.status).toBe(403);
  });

  test('Agente 7 (conversationalHistory) ejecuta fallback automático a Tavily cuando no hay campañas', async () => {
    reportChatModel.getConversationById.mockResolvedValueOnce({ id: 'conv-empty', usuario_id: userId });
    campaignModel.listCampaigns.mockResolvedValueOnce([]);
    agentModel.listRecentFindings.mockResolvedValueOnce([]);
    tavilySearchClient.searchWeb.mockResolvedValueOnce({
      query: 'ofertas iPhone 17',
      answer: 'iShop ofrece financiamiento a 24 meses.',
      results: [
        {
          title: 'Promociones iPhone | iShop',
          url: 'https://cr.tiendasishop.com/collections/promociones-iphone',
          description: 'Financiamiento 24 meses sin intereses.',
        },
      ],
      total: 1,
    });
    agentModel.createChatMessage
      .mockResolvedValueOnce({ id: 'msg-u2', rol: 'usuario', contenido: 'ofertas iPhone 17' })
      .mockResolvedValueOnce({
        id: 'msg-a2',
        rol: 'asistente',
        contenido: 'En iShop hay financiamiento a 24 meses según https://cr.tiendasishop.com/collections/promociones-iphone.',
        contexto_utilizado: {
          campanas_consultadas: [],
          hallazgos_consultados: [],
          busqueda_web_automatica: true,
          fuentes_observadas: [
            {
              titulo: 'Promociones iPhone | iShop',
              url_fuente: 'https://cr.tiendasishop.com/collections/promociones-iphone',
            },
          ],
        },
      });
    aiProvider.generateText.mockResolvedValueOnce({
      text: 'En iShop hay financiamiento a 24 meses según https://cr.tiendasishop.com/collections/promociones-iphone.',
      provider: 'deepseek',
      model: 'deepseek-chat',
    });

    const r = await conversationalHistoryAgent.execute({
      organizacionId: orgId,
      usuarioId: userId,
      rol: 'analista',
      conversacionId: 'conv-empty',
      contenido: 'ofertas iPhone 17',
    });

    expect(tavilySearchClient.searchWeb).toHaveBeenCalledWith({
      query: 'ofertas iPhone 17',
      maxResults: 6,
      searchDepth: 'advanced',
      includeAnswer: true,
    });
    expect(agentModel.createChatMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        rol: 'asistente',
        contextoUtilizado: expect.objectContaining({
          busqueda_web_automatica: true,
          fuentes_observadas: [
            {
              titulo: 'Promociones iPhone | iShop',
              url_fuente: 'https://cr.tiendasishop.com/collections/promociones-iphone',
            },
          ],
        }),
      })
    );
    expect(r.mensaje_asistente.contenido).toContain('https://cr.tiendasishop.com/collections/promociones-iphone');
  });
});

describe('GET /api/agents: catálogo de agentes', () => {
  const agentController = require('../src/controllers/agentController');

  test('lista los 10 agentes reales con endpoint y roles coherentes con las rutas', () => {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    agentController.listAgents({}, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const { items } = res.json.mock.calls[0][0];
    expect(items).toHaveLength(10);
    expect(items.map((a) => a.id)).toEqual(
      expect.arrayContaining(['team_supervision', 'campaign_pilot', 'strategy_advisor'])
    );

    const supervision = items.find((a) => a.id === 'team_supervision');
    expect(supervision.endpoint).toBe('POST /api/agents/team-supervision');
    expect(supervision.roles).toEqual(['administrador']);

    const pilot = items.find((a) => a.id === 'campaign_pilot');
    expect(pilot.endpoint).toBe('POST /api/agents/campaign-pilot');
    expect(pilot.roles).toEqual(['administrador', 'analista']);
  });
});
