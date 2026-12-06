process.env.NODE_ENV = 'test';

const geoService = require('../src/services/geoService');

jest.mock('../src/models/geoModel');
const geoModel = require('../src/models/geoModel');

describe('geoService — Mapa de Ecos', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('construye nodos y aristas conectando consulta -> respuesta -> marca/competidor -> fuente y caso sin_fuente', async () => {
    const orgId = '10000000-0000-4000-8000-000000000001';

    geoModel.listGeoQueries.mockResolvedValueOnce([
      { id: 'q1', texto: '¿Mejor plataforma B2B?', frecuencia: 'semanal', activa: true },
    ]);
    geoModel.listResponses.mockResolvedValueOnce([
      { id: 'r11111111', consulta_id: 'q1', ejecucion_id: 'e1', creada_en: '2026-12-05T10:00:00Z' },
      { id: 'r22222222', consulta_id: 'q1', ejecucion_id: 'e2', creada_en: '2026-12-05T11:00:00Z' },
    ]);
    geoModel.listMentions.mockResolvedValueOnce([
      {
        id: 'm1',
        respuesta_id: 'r11111111',
        es_marca_propia: true,
        marca_id: 'brand-1',
        marca_nombre: 'Marca Demo Órbita',
        prominencia: 'recomendada',
        tono: 'positivo',
        confianza: '0.920',
      },
      {
        id: 'm2',
        respuesta_id: 'r11111111',
        es_marca_propia: false,
        competidor_id: 'comp-1',
        competidor_nombre: 'Competidor Alfa',
        prominencia: 'comparada',
        tono: 'neutral',
        confianza: '0.850',
      },
    ]);
    geoModel.listSources.mockResolvedValueOnce([
      {
        id: 'f1',
        respuesta_id: 'r11111111',
        url_fuente: 'https://example.org/review',
        dominio: 'example.org',
        titulo: 'Guía B2B',
        sin_fuente: false,
      },
      {
        id: 'f2',
        respuesta_id: 'r22222222',
        url_fuente: null,
        dominio: null,
        titulo: null,
        sin_fuente: true,
      },
    ]);

    const echoMap = await geoService.getEchoMap(orgId);

    expect(echoMap.nodes.some((n) => n.id === 'consulta:q1' && n.type === 'consulta')).toBe(true);
    expect(echoMap.nodes.some((n) => n.id === 'marca:brand-1' && n.type === 'marca')).toBe(true);
    expect(echoMap.nodes.some((n) => n.id === 'competidor:comp-1' && n.type === 'competidor')).toBe(true);
    expect(echoMap.nodes.some((n) => n.id === 'fuente:f1' && n.type === 'fuente')).toBe(true);
    expect(echoMap.nodes.some((n) => n.id === 'sin_fuente:r22222222' && n.type === 'sin_fuente')).toBe(true);

    expect(echoMap.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ from: 'consulta:q1', to: 'respuesta:r11111111', relation: 'genero_respuesta' }),
        expect.objectContaining({ from: 'respuesta:r11111111', to: 'marca:brand-1', relation: 'menciona' }),
        expect.objectContaining({ from: 'respuesta:r11111111', to: 'fuente:f1', relation: 'cita_fuente' }),
        expect.objectContaining({ from: 'respuesta:r22222222', to: 'sin_fuente:r22222222', relation: 'sin_fuente' }),
      ])
    );

    expect(echoMap.summary).toEqual({
      total_consultas: 1,
      total_respuestas: 2,
      menciones_marca_propia: 1,
      menciones_competidores: 1,
      fuentes_citadas: 1,
      respuestas_sin_fuente: 1,
    });
  });
});
