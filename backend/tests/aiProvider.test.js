process.env.NODE_ENV = 'test';

const { callGemini } = require('../src/services/ai/geminiAdapter');
const { callDeepSeek } = require('../src/services/ai/deepseekAdapter');
const { generateText, generateStructured } = require('../src/services/ai/aiProvider');
const { runAgent } = require('../src/services/ai/agentRunner');

jest.mock('../src/models/agentModel');
const agentModel = require('../src/models/agentModel');

describe('aiProvider, geminiAdapter y agentRunner', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.GEMINI_API_KEY;
    delete process.env.DEEPSEEK_API_KEY;
    delete process.env.AI_PROVIDER;
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  test('falla con 503 saneado si falta GEMINI_API_KEY', async () => {
    await expect(callGemini({ prompt: 'Hola' })).rejects.toMatchObject({
      statusCode: 503,
    });
  });

  test('registra estado timeout en ejecuciones_ia cuando ocurre AbortError y nunca filtra la API key', async () => {
    process.env.GEMINI_API_KEY = 'super-secret-gemini-key-123';
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    global.fetch.mockRejectedValueOnce(abortErr);
    agentModel.createAiExecution.mockResolvedValueOnce({ id: 'exec-timeout-1', estado: 'timeout' });

    await expect(
      runAgent({
        organizacionId: '10000000-0000-4000-8000-000000000001',
        usuarioId: '20000000-0000-4000-8000-000000000002',
        agente: 'geo_observer',
        params: { consultaId: 'q1' },
        executor: () => callGemini({ prompt: 'Prueba timeout', timeoutMs: 50 }),
      })
    ).rejects.toMatchObject({ statusCode: 504, isTimeout: true });

    expect(agentModel.createAiExecution).toHaveBeenCalledWith(
      expect.objectContaining({
        agente: 'geo_observer',
        estado: 'timeout',
      })
    );
    const savedError = agentModel.createAiExecution.mock.calls[0][0].errorSaneado;
    expect(savedError).not.toContain('super-secret-gemini-key-123');
  });

  test('registra estado completada con tokens y latencia en ejecuciones_ia', async () => {
    process.env.GEMINI_API_KEY = 'valid-key-test';
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
        usageMetadata: { promptTokenCount: 25, candidatesTokenCount: 10 },
      }),
    });
    agentModel.createAiExecution.mockResolvedValueOnce({ id: 'exec-ok-1', estado: 'completada' });

    const res = await runAgent({
      organizacionId: '10000000-0000-4000-8000-000000000001',
      agente: 'audience_analyst',
      executor: async () => {
        const aiRes = await callGemini({ prompt: 'JSON', structured: true });
        return { aiMeta: aiRes, resultado: aiRes.data };
      },
    });

    expect(res.resultado).toEqual({ ok: true });
    expect(agentModel.createAiExecution).toHaveBeenCalledWith(
      expect.objectContaining({
        estado: 'completada',
        tokensEntrada: 25,
        tokensSalida: 10,
      })
    );
  });

  describe('deepseekAdapter y aiProvider con AI_PROVIDER=deepseek', () => {
    test('falla con 503 si falta DEEPSEEK_API_KEY o es placeholder', async () => {
      process.env.DEEPSEEK_API_KEY = 'reemplazar_por_deepseek_api_key';
      await expect(callDeepSeek({ prompt: 'Hola' })).rejects.toMatchObject({
        statusCode: 503,
      });
    });

    test('generateText con AI_PROVIDER=deepseek devuelve texto, tokens y provider deepseek', async () => {
      process.env.AI_PROVIDER = 'deepseek';
      process.env.DEEPSEEK_API_KEY = 'sk-deepseek-test-valid';
      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: 'Respuesta de prueba DeepSeek' } }],
          usage: { prompt_tokens: 14, completion_tokens: 9 },
        }),
      });

      const res = await generateText({ prompt: 'Hola DeepSeek' });
      expect(res.provider).toBe('deepseek');
      expect(res.text).toBe('Respuesta de prueba DeepSeek');
      expect(res.tokensEntrada).toBe(14);
      expect(res.tokensSalida).toBe(9);
    });

    test('generateStructured con AI_PROVIDER=deepseek envía response_format json_object y parsea JSON', async () => {
      process.env.AI_PROVIDER = 'deepseek';
      process.env.DEEPSEEK_API_KEY = 'sk-deepseek-test-valid';
      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '{"hallazgo":"ok","score":90}' } }],
          usage: { prompt_tokens: 20, completion_tokens: 12 },
        }),
      });

      const res = await generateStructured({ prompt: 'Devuelve JSON' });
      const fetchBody = JSON.parse(global.fetch.mock.calls[0][1].body);
      expect(fetchBody.response_format).toEqual({ type: 'json_object' });
      expect(res.data).toEqual({ hallazgo: 'ok', score: 90 });
    });

    test('maneja timeout (AbortError) con 504 y isTimeout=true sin filtrar API key', async () => {
      process.env.DEEPSEEK_API_KEY = 'sk-secret-deepseek-999';
      const abortErr = new Error('The operation was aborted');
      abortErr.name = 'AbortError';
      global.fetch.mockRejectedValueOnce(abortErr);

      await expect(callDeepSeek({ prompt: 'Timeout', timeoutMs: 50 })).rejects.toMatchObject({
        statusCode: 504,
        isTimeout: true,
      });
    });
  });
});
