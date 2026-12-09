const { env } = require('../../config/env');

const DEFAULT_MODEL = 'deepseek-chat';
const DEFAULT_TIMEOUT_MS = 20000;
const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';

function createProviderError(statusCode, message, { isTimeout = false } = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.isTimeout = isTimeout;
  return err;
}

function getApiKey() {
  const key = (process.env.DEEPSEEK_API_KEY || env.deepseekApiKey || '').trim();
  if (!key || key.startsWith('reemplazar_por_')) {
    throw createProviderError(
      503,
      'Proveedor de IA DeepSeek no configurado: falta DEEPSEEK_API_KEY válida.'
    );
  }
  return key;
}

function sanitizeMessage(msg, apiKey) {
  let clean = String(msg || 'Error al comunicarse con DeepSeek.');
  if (apiKey) {
    clean = clean.split(apiKey).join('[REDACTED]');
  }
  return clean;
}

async function callDeepSeek({
  prompt,
  systemInstruction = '',
  structured = false,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const apiKey = getApiKey();
  const model = (process.env.DEEPSEEK_MODEL || env.deepseekModel || DEFAULT_MODEL).trim();
  const startedAt = Date.now();

  const messages = [];
  const sysContent = structured
    ? `${systemInstruction ? `${systemInstruction}\n` : ''}Responde estrictamente con un objeto JSON válido sin texto adicional ni bloques markdown.`
    : systemInstruction;

  if (sysContent) {
    messages.push({ role: 'system', content: sysContent });
  }
  messages.push({ role: 'user', content: prompt });

  const body = {
    model,
    messages,
    ...(structured ? { response_format: { type: 'json_object' } } : {}),
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(DEEPSEEK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err && err.name === 'AbortError') {
      throw createProviderError(
        504,
        'Tiempo de espera agotado al consultar DeepSeek.',
        { isTimeout: true }
      );
    }
    throw createProviderError(502, sanitizeMessage(err.message, apiKey));
  } finally {
    clearTimeout(timer);
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch (_err) {
    payload = null;
  }

  if (!response.ok) {
    const rawErr = payload?.error?.message || `Error HTTP ${response.status} en DeepSeek.`;
    throw createProviderError(
      response.status >= 500 ? 502 : response.status,
      sanitizeMessage(rawErr, apiKey)
    );
  }

  const text = payload?.choices?.[0]?.message?.content || '';
  const tokensEntrada = payload?.usage?.prompt_tokens ?? null;
  const tokensSalida = payload?.usage?.completion_tokens ?? null;
  const latenciaMs = Date.now() - startedAt;

  let data = null;
  if (structured) {
    try {
      data = JSON.parse(text);
    } catch (_parseErr) {
      throw createProviderError(
        502,
        'DeepSeek devolvió una respuesta que no es JSON válido en modo estructurado.'
      );
    }
  }

  return {
    text,
    data,
    provider: 'deepseek',
    model,
    tokensEntrada,
    tokensSalida,
    latenciaMs,
  };
}

function generateText(opts) {
  return callDeepSeek({ ...opts, structured: false });
}

function generateStructured(opts) {
  return callDeepSeek({ ...opts, structured: true });
}

module.exports = {
  callDeepSeek,
  generateText,
  generateStructured,
  DEFAULT_MODEL,
};
