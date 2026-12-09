process.env.NODE_ENV = 'test';

const { env } = require('../src/config/env');
const { searchWeb } = require('../src/services/integrations/tavilySearchClient');

describe('tavilySearchClient', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.TAVILY_API_KEY;
    env.tavilyApiKey = '';
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  test('falla con 503 si falta TAVILY_API_KEY', async () => {
    await expect(searchWeb({ query: 'marketing B2B' })).rejects.toMatchObject({
      statusCode: 503,
    });
  });

  test('devuelve { query, results: [{ title, url, description }], total }', async () => {
    process.env.TAVILY_API_KEY = 'tvly-test-key';
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        results: [
          {
            title: 'Tendencias Marketing 2026',
            url: 'https://example.org/tendencias',
            content: 'Resumen observado de tendencias.',
          },
        ],
      }),
    });

    const res = await searchWeb({ query: 'tendencias marketing' });
    expect(res).toEqual({
      query: 'tendencias marketing',
      results: [
        {
          title: 'Tendencias Marketing 2026',
          url: 'https://example.org/tendencias',
          description: 'Resumen observado de tendencias.',
        },
      ],
      total: 1,
    });
  });

  test('maneja error 429 y timeout de forma saneada', async () => {
    process.env.TAVILY_API_KEY = 'tvly-test-key';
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
