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
jest.mock('../src/services/integrations/cloudflareImageClient', () => ({
  MODEL_ID: '@cf/black-forest-labs/flux-1-schnell',
  generateImage: jest.fn(),
}));
jest.mock('pdf-parse', () =>
  jest.fn(async () => ({
    text: 'Libro de Marca Oficial Cafe Bruma. Colores #3B2A1E #E8DCC8 #B5651D. Tipografia Faustina. Tono calido artesanal.',
  }))
);

const db = require('../src/config/db');
const aiProvider = require('../src/services/ai/aiProvider');
const agentModel = require('../src/models/agentModel');
const cloudflareImageClient = require('../src/services/integrations/cloudflareImageClient');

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
    cloudflareImageClient.generateImage.mockResolvedValue({
      ok: false,
      imageDataUrl: null,
      model: '@cf/black-forest-labs/flux-1-schnell',
      reason: 'missing_credentials',
    });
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

  test('analista obtiene 200 en POST /api/agents/campaign-pilot enviando solo contexto_texto', async () => {
    aiProvider.generateStructured.mockResolvedValueOnce({
      provider: 'deepseek',
      model: 'deepseek-chat',
      data: {
        resumen_piloto: {
          titulo: 'Campaña iPhone 17 iShop CR',
          propuesta_valor: 'Financiamiento a 24 meses sin intereses y audífonos JBL de regalo',
          tono: 'Directo y comercial',
          canales_recomendados: ['Instagram', 'Facebook'],
        },
        pieza_visual: {
          formato: 'Post IG 4:5',
          estilo_visual: 'minimal_apple',
          image_prompt_en:
            'Sleek iPhone 17 smartphone on minimalist white studio pedestal, soft shadows, no text, no words, no letters, clean studio photography',
          marca_visible: 'iShop Costa Rica',
          badge_oferta: '24 MESES SIN INTERESES',
          titular_principal: 'iPhone 17 desde $1,189',
          subtitular: 'Llévatelo desde ₡22,500 al mes',
          precio_o_gancho: '$1,189.00 o $49.54/mes',
          beneficios: [
            'Audífonos JBL de regalo en 256 GB Blanco',
            'Envío gratis o retiro en tienda',
            'Bono de $80 en accesorios con Trade In',
          ],
          cta: 'Ver oferta en iShop',
          paleta_colores: ['#FFFFFF', '#1D1D1F', '#0071E3'],
          copy_redes: 'Aprovecha el iPhone 17 desde $1,189.00 en iShop Costa Rica.',
          visual_brief: 'Tarjeta vertical 4:5 minimalista Apple con acento azul.',
        },
        metas_proyectadas: [{ nombre_kpi: 'clics', valor_objetivo: 500, unidad: 'clics' }],
        cronograma_tareas: [{ titulo: 'Publicar Post IG 4:5', descripcion: 'Subir arte', prioridad: 'alta', dias_desde_inicio: 1 }],
        consultas_geo_iniciales: [{ prompt_texto: 'Ofertas iPhone 17 Costa Rica', plataforma_objetivo: 'ChatGPT' }],
      },
      tokensEntrada: 200,
      tokensSalida: 260,
      latenciaMs: 520,
    });
    cloudflareImageClient.generateImage.mockResolvedValueOnce({
      ok: true,
      imageDataUrl: 'data:image/png;base64,ZmFrZQ==',
      model: '@cf/black-forest-labs/flux-1-schnell',
    });
    agentModel.createAiExecution.mockResolvedValueOnce({ id: 'exec-pilot-ctx', estado: 'completada' });

    const res = await request(app)
      .post('/api/agents/campaign-pilot')
      .set('Authorization', `Bearer ${signFor(analistaId, 'analista')}`)
      .send({
        contexto_texto:
          'En iShop Costa Rica el iPhone 17 aparece desde $1,189.00 o $49.54 por 24 meses sin intereses, con audífonos JBL de regalo y bono de $80 en Trade In.',
      });

    expect(res.status).toBe(200);
    expect(res.body.resultado.resumen_piloto.titulo).toBe('Campaña iPhone 17 iShop CR');
    expect(res.body.resultado.pieza_visual).toEqual(
      expect.objectContaining({
        formato: 'Post IG 4:5',
        estilo_visual: 'minimal_apple',
        imagen_ia_url: 'data:image/png;base64,ZmFrZQ==',
        imagen_ia_modelo: '@cf/black-forest-labs/flux-1-schnell',
        imagen_ia_estado: 'ok',
        marca_visible: 'iShop Costa Rica',
        badge_oferta: '24 MESES SIN INTERESES',
        precio_o_gancho: '$1,189.00 o $49.54/mes',
        cta: 'Ver oferta en iShop',
      })
    );
    expect(res.body.resultado.pieza_visual.beneficios).toHaveLength(3);
    expect(res.body.resultado.pieza_visual.paleta_colores).toHaveLength(3);
  });

  test('analista envía estilo_diseno personalizado y moldea image_prompt_en, paleta_colores y contraste_texto', async () => {
    aiProvider.generateStructured.mockResolvedValueOnce({
      provider: 'deepseek',
      model: 'deepseek-chat',
      data: {
        resumen_piloto: {
          titulo: 'Noche Retro Neón',
          propuesta_valor: 'Edición especial años 80 con sonido envolvente',
          tono: 'Eléctrico y nostálgico',
          canales_recomendados: ['Instagram', 'Facebook'],
        },
        pieza_visual: {
          formato: 'Post IG 4:5',
          estilo_visual: 'retro_neon',
          contraste_texto: 'light',
          image_prompt_en:
            'Retro 80s neon synthwave headphones glowing in magenta and cyan studio lights, no text, no words, no letters',
          marca_visible: 'SonicWave 80',
          badge_oferta: 'EDICIÓN LIMITADA',
          titular_principal: 'Sonido Retro Neón',
          subtitular: 'Potencia 80s con tecnología actual',
          precio_o_gancho: '$149.00 lanzamiento',
          beneficios: ['Luces LED magenta y cian', 'Batería de 40 horas'],
          cta: 'Comprar edición neón',
          paleta_colores: ['#120428', '#00F5D4', '#FF2A85'],
          copy_redes: 'Vuelve a los 80s con SonicWave.',
          visual_brief: 'Estética retro neón con alto contraste.',
        },
        metas_proyectadas: [{ nombre_kpi: 'ventas', valor_objetivo: 200, unidad: 'unidades' }],
        cronograma_tareas: [{ titulo: 'Lanzar reel neón', descripcion: 'Publicar en IG', prioridad: 'alta', dias_desde_inicio: 1 }],
        consultas_geo_iniciales: [{ prompt_texto: 'Audífonos estilo retro neón', plataforma_objetivo: 'ChatGPT' }],
      },
      tokensEntrada: 180,
      tokensSalida: 240,
      latenciaMs: 410,
    });
    cloudflareImageClient.generateImage.mockResolvedValueOnce({
      ok: true,
      imageDataUrl: 'data:image/png;base64,bmVvbg==',
      model: '@cf/black-forest-labs/flux-1-schnell',
      reason: 'ok',
    });
    agentModel.createAiExecution.mockResolvedValueOnce({ id: 'exec-pilot-custom', estado: 'completada' });

    const res = await request(app)
      .post('/api/agents/campaign-pilot')
      .set('Authorization', `Bearer ${signFor(analistaId, 'analista')}`)
      .send({
        contexto_texto: 'Lanzamiento de audífonos SonicWave 80 desde $149.00 con 40 horas de batería.',
        estilo_diseno: 'Retro neón 80s con tonos magenta y cian',
      });

    expect(res.status).toBe(200);
    const aiCallPrompt = JSON.parse(aiProvider.generateStructured.mock.calls[0][0].prompt);
    expect(aiCallPrompt.estilo_diseno).toBe('Retro neón 80s con tonos magenta y cian');
    expect(res.body.resultado.pieza_visual).toEqual(
      expect.objectContaining({
        estilo_visual: 'retro_neon',
        contraste_texto: 'light',
        paleta_colores: ['#120428', '#00F5D4', '#FF2A85'],
        imagen_ia_estado: 'ok',
      })
    );
    expect(res.body.resultado.pieza_visual.image_prompt_en).toContain('magenta and cyan');
    expect(res.body.resultado.pieza_visual.image_prompt_en).toContain('no text');
  });

  test('GET y PUT /api/organizations/brand-book guardan y leen libro_marca_json con RBAC', async () => {
    const savedBrandBook = {
      nombre_marca: 'Café Bruma',
      colores_hex: ['#3B2A1E', '#E8DCC8', '#B5651D'],
      tipografia: 'Faustina + Instrument Sans',
      tono_voz: 'Cálido y artesanal',
      lineamientos: 'Priorizar luz natural y fotografía real.',
    };

    db.query.mockImplementation(async (sql, params) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion')) {
        const uid = params[0];
        const map = { [adminId]: 'administrador', [clienteId]: 'cliente' };
        return {
          rows: [{ id: 'm-1', organizacion_id: orgId, usuario_id: uid, rol: map[uid] || 'cliente', activo: true }],
        };
      }
      if (sql.includes('UPDATE organizaciones')) {
        return { rows: [{ id: orgId, nombre: 'Órbita Demo', libro_marca_json: JSON.parse(params[1]) }] };
      }
      if (sql.includes('FROM organizaciones')) {
        return { rows: [{ id: orgId, nombre: 'Órbita Demo', libro_marca_json: savedBrandBook }] };
      }
      return { rows: [] };
    });

    const forbidden = await request(app)
      .put('/api/organizations/brand-book')
      .set('Authorization', `Bearer ${signFor(clienteId, 'cliente')}`)
      .send(savedBrandBook);
    expect(forbidden.status).toBe(403);

    const putRes = await request(app)
      .put('/api/organizations/brand-book')
      .set('Authorization', `Bearer ${signFor(adminId, 'administrador')}`)
      .send(savedBrandBook);
    expect(putRes.status).toBe(200);
    expect(putRes.body.libro_marca).toEqual(savedBrandBook);

    const getRes = await request(app)
      .get('/api/organizations/brand-book')
      .set('Authorization', `Bearer ${signFor(clienteId, 'cliente')}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.libro_marca.nombre_marca).toBe('Café Bruma');
  });

  test('POST /api/agents/campaign-pilot con producto_imagen_url usa foto real sin llamar a Cloudflare', async () => {
    const productDataUri = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
    aiProvider.generateStructured.mockResolvedValueOnce({
      provider: 'deepseek',
      model: 'deepseek-chat',
      data: {
        resumen_piloto: {
          titulo: 'Espresso Bruma en Casa',
          propuesta_valor: 'Café molido artesanal 500g con envío gratis',
          tono: 'Cálido',
          canales_recomendados: ['Instagram'],
        },
        pieza_visual: {
          formato: 'Post IG 4:5',
          estilo_visual: 'editorial',
          contraste_texto: 'light',
          marca_visible: 'Café Bruma',
          badge_oferta: 'ENVÍO GRATIS',
          titular_principal: 'Tu Espresso Bruma',
          subtitular: 'Tueste fresco semanal',
          precio_o_gancho: '₡6,500 / 500g',
          beneficios: ['100% Arábica de altura', 'Molienda al instante'],
          cta: 'Pedir ahora',
          paleta_colores: ['#3B2A1E', '#E8DCC8', '#B5651D'],
          copy_redes: 'Lleva Café Bruma a tu mesa.',
          visual_brief: 'Foto real del empaque con overlay editorial.',
        },
        metas_proyectadas: [{ nombre_kpi: 'pedidos', valor_objetivo: 80, unidad: 'unidades' }],
        cronograma_tareas: [{ titulo: 'Publicar en IG', descripcion: 'Feed 4:5', prioridad: 'alta', dias_desde_inicio: 1 }],
        consultas_geo_iniciales: [{ prompt_texto: 'Mejor café artesanal Costa Rica', plataforma_objetivo: 'ChatGPT' }],
      },
      tokensEntrada: 160,
      tokensSalida: 220,
      latenciaMs: 390,
    });
    cloudflareImageClient.generateImage.mockResolvedValueOnce({
      ok: true,
      imageDataUrl: 'data:image/png;base64,Zm9uZG8=',
      model: '@cf/black-forest-labs/flux-1-schnell',
      reason: 'ok',
    });
    agentModel.createAiExecution.mockResolvedValueOnce({ id: 'exec-pilot-photo', estado: 'completada' });

    const res = await request(app)
      .post('/api/agents/campaign-pilot')
      .set('Authorization', `Bearer ${signFor(analistaId, 'analista')}`)
      .send({
        contexto_texto: 'Café Bruma 500g tueste fresco semanal a ₡6,500 con envío gratis.',
        producto_imagen_url: productDataUri,
      });

    expect(res.status).toBe(200);
    expect(cloudflareImageClient.generateImage).toHaveBeenCalledWith(
      expect.stringContaining('no text'),
      { timeoutMs: 12000 }
    );
    expect(res.body.resultado.pieza_visual).toEqual(
      expect.objectContaining({
        imagen_ia_url: productDataUri,
        fondo_ia_url: 'data:image/png;base64,Zm9uZG8=',
        imagen_ia_modelo: 'producto_subido',
        imagen_ia_estado: 'custom_product',
        marca_visible: 'Café Bruma',
      })
    );
  });

  test('POST /api/organizations/brand-book/pdf extrae identidad desde PDF, guarda en BD y bloquea cliente/auditor con 403', async () => {
    db.query.mockImplementation(async (sql, params) => {
      if (sql.includes('FROM tokens_revocados')) return { rows: [] };
      if (sql.includes('FROM miembros_organizacion')) {
        const uid = params[0];
        const map = {
          [adminId]: 'administrador',
          [clienteId]: 'cliente',
          [auditorId]: 'auditor',
        };
        return {
          rows: [{ id: 'm-1', organizacion_id: orgId, usuario_id: uid, rol: map[uid] || 'cliente', activo: true }],
        };
      }
      if (sql.includes('UPDATE organizaciones')) {
        return { rows: [{ id: orgId, nombre: 'Órbita Demo', libro_marca_json: JSON.parse(params[1]) }] };
      }
      return { rows: [] };
    });

    const fakePdfBase64 = Buffer.from('%PDF-1.4 fake content').toString('base64');

    for (const [uid, rol] of [
      [clienteId, 'cliente'],
      [auditorId, 'auditor'],
    ]) {
      const forbidden = await request(app)
        .post('/api/organizations/brand-book/pdf')
        .set('Authorization', `Bearer ${signFor(uid, rol)}`)
        .send({ filename: 'manual.pdf', pdfBase64: fakePdfBase64 });
      expect(forbidden.status).toBe(403);
    }

    aiProvider.generateStructured.mockResolvedValueOnce({
      provider: 'deepseek',
      model: 'deepseek-chat',
      data: {
        nombre_marca: 'Café Bruma',
        colores_hex: ['#3B2A1E', '#E8DCC8', '#B5651D'],
        tipografia: 'Faustina',
        tono_voz: 'Cálido artesanal',
        lineamientos: 'Fotografía natural y mensajes claros.',
      },
    });

    const res = await request(app)
      .post('/api/organizations/brand-book/pdf')
      .set('Authorization', `Bearer ${signFor(adminId, 'administrador')}`)
      .send({
        filename: 'Libro_Marca_Cafe_Bruma.pdf',
        pdfBase64: `data:application/pdf;base64,${fakePdfBase64}`,
      });

    expect(res.status).toBe(200);
    expect(res.body.libro_marca).toEqual(
      expect.objectContaining({
        nombre_marca: 'Café Bruma',
        colores_hex: ['#3B2A1E', '#E8DCC8', '#B5651D'],
        tipografia: 'Faustina',
        pdf_nombre: 'Libro_Marca_Cafe_Bruma.pdf',
      })
    );
  });
});
