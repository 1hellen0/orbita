process.env.NODE_ENV = 'test';

const { callGemini } = require('../src/services/ai/geminiAdapter');
const { runAgent } = require('../src/services/ai/agentRunner');

jest.mock('../src/models/agentModel');
const agentModel = require('../src/models/agentModel');

describe('aiProvider, geminiAdapter y agentRunner', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.GEMINI_API_KEY;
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
});
