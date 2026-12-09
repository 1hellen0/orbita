const { env } = require('../../config/env');

const DEFAULT_MODEL = 'gemini-2.5-flash';
const DEFAULT_TIMEOUT_MS = 20000;

function sanitizeSecret(message, secret) {
  if (!message) return 'Error de comunicación con el proveedor de IA.';
  let clean = String(message);
  if (secret) {
    clean = clean.split(secret).join('[REDACTED]');
  }
  return clean.replace(/key=[^&\s]+/gi, 'key=[REDACTED]');
}

function createProviderError(statusCode, message, isTimeout = false) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.isTimeout = isTimeout;
  return err;
}

async function callGemini({ prompt, systemInstruction = '', structured = false, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const apiKey = process.env.GEMINI_API_KEY || env.geminiApiKey;
  const model = process.env.GEMINI_MODEL || env.geminiModel || DEFAULT_MODEL;

  if (!apiKey || /reemplazar_por_/i.test(apiKey)) {
    throw createProviderError(503, 'El proveedor de IA (Gemini) no está configurado.');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: structured
      ? { responseMimeType: 'application/json', temperature: 0.2 }
      : { temperature: 0.3 },
  };

  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = Date.now();

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const latenciaMs = Date.now() - start;

    if (!response.ok) {
      const status = response.status === 429 ? 503 : 502;
      throw createProviderError(
        status,
        `Error HTTP ${response.status} al consultar el proveedor de IA.`
      );
    }

    const payload = await response.json();
    const text =
      payload?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    const usage = payload?.usageMetadata || {};

    let data = null;
    if (structured) {
      try {
        data = JSON.parse(text);
      } catch (_e) {
        throw createProviderError(502, 'El proveedor de IA devolvió JSON inválido.');
      }
    }

    return {
      text,
      data,
      provider: 'gemini',
      model,
      tokensEntrada: usage.promptTokenCount ?? null,
      tokensSalida: usage.candidatesTokenCount ?? null,
      latenciaMs,
    };
  } catch (err) {
    if (err.name === 'AbortError') {
      throw createProviderError(504, 'Tiempo de espera agotado al consultar el proveedor de IA.', true);
    }
    if (err.statusCode) {
      err.message = sanitizeSecret(err.message, apiKey);
      throw err;
    }
    throw createProviderError(502, sanitizeSecret(err.message, apiKey));
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { callGemini, sanitizeSecret, DEFAULT_MODEL };
