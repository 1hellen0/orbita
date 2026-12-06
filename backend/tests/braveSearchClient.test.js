process.env.NODE_ENV = 'test';

const { searchWeb } = require('../src/services/integrations/braveSearchClient');

describe('braveSearchClient', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.BRAVE_SEARCH_API_KEY;
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  test('falla con 503 si falta BRAVE_SEARCH_API_KEY', async () => {
    await expect(searchWeb({ query: 'marketing B2B' })).rejects.toMatchObject({
      statusCode: 503,
    });
  });

  test('devuelve resultados estructurados con url_fuente real', async () => {
    process.env.BRAVE_SEARCH_API_KEY = 'brave-test-token';
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        web: {
          results: [
            {
              title: 'Tendencias Marketing 2026',
              url: 'https://example.org/tendencias',
              description: 'Resumen observado de tendencias.',
              page_age: '2026-12-01T00:00:00Z',
            },
          ],
        },
      }),
    });

    const results = await searchWeb({ query: 'tendencias marketing' });
    expect(results).toEqual([
      {
        titulo: 'Tendencias Marketing 2026',
        url_fuente: 'https://example.org/tendencias',
        resumen_observado: 'Resumen observado de tendencias.',
        publicada_en: '2026-12-01T00:00:00Z',
      },
    ]);
  });

  test('maneja error 429 y timeout de forma saneada', async () => {
    process.env.BRAVE_SEARCH_API_KEY = 'brave-test-token';
    global.fetch.mockResolvedValueOnce({ ok: false, status: 429 });
    await expect(searchWeb({ query: 'cuota' })).rejects.toMatchObject({ statusCode: 503 });

    const abortErr = new Error('aborted');
    abortErr.name = 'AbortError';
    global.fetch.mockRejectedValueOnce(abortErr);
    await expect(searchWeb({ query: 'lento', timeoutMs: 20 })).rejects.toMatchObject({
      statusCode: 504,
      isTimeout: true,
    });
  });
});
