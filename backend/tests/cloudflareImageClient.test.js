const cloudflareImageClient = require('../src/services/integrations/cloudflareImageClient');

describe('cloudflareImageClient (FLUX.1-schnell)', () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.resetAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
  });

  test('devuelve missing_credentials sin lanzar error cuando faltan variables de entorno', async () => {
    delete process.env.CLOUDFLARE_ACCOUNT_ID;
    delete process.env.CLOUDFLARE_API_TOKEN;

    const res = await cloudflareImageClient.generateImage('studio smartphone photography');

    expect(res).toEqual({
      ok: false,
      imageDataUrl: null,
      model: '@cf/black-forest-labs/flux-1-schnell',
      reason: 'missing_credentials',
    });
  });

  test('convierte respuesta JSON con result.image base64 en data URL PNG', async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = 'acc-123';
    process.env.CLOUDFLARE_API_TOKEN = 'tok-xyz';

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({
        success: true,
        result: { image: 'iVBORw0KGgoAAAANSUhEUg==' },
      }),
    });

    const res = await cloudflareImageClient.generateImage(
      'minimalist iPhone 17 on white pedestal, no text, no words, no letters, clean studio photography'
    );

    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.cloudflare.com/client/v4/accounts/acc-123/ai/run/@cf/black-forest-labs/flux-1-schnell',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer tok-xyz',
          'Content-Type': 'application/json',
        }),
      })
    );
    expect(res).toEqual({
      ok: true,
      imageDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
      model: '@cf/black-forest-labs/flux-1-schnell',
      reason: 'ok',
    });
  });

  test('retorna fallback limpio ante error HTTP de Cloudflare sin romper el piloto', async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = 'acc-123';
    process.env.CLOUDFLARE_API_TOKEN = 'tok-xyz';

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 429,
    });

    const res = await cloudflareImageClient.generateImage('studio photo');

    expect(res).toEqual({
      ok: false,
      imageDataUrl: null,
      model: '@cf/black-forest-labs/flux-1-schnell',
      reason: 'http_429',
    });
  });
});
