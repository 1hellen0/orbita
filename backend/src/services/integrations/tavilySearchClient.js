const { env } = require('../../config/env');

const TAVILY_ENDPOINT = 'https://api.tavily.com/search';
const DEFAULT_TIMEOUT_MS = 10000;

function createSearchError(statusCode, message, isTimeout = false) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.isTimeout = isTimeout;
  return err;
}

function isConfigured() {
  const apiKey = process.env.TAVILY_API_KEY || env.tavilyApiKey;
  return Boolean(apiKey && !/reemplazar_por_/i.test(apiKey));
}

async function searchWeb({
  query,
  maxResults = 6,
  searchDepth = 'advanced',
  includeAnswer = true,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const apiKey = process.env.TAVILY_API_KEY || env.tavilyApiKey;
  if (!apiKey || /reemplazar_por_/i.test(apiKey)) {
    throw createSearchError(503, 'La API externa de búsqueda (Tavily) no está configurada.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(TAVILY_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        search_depth: searchDepth,
        include_answer: Boolean(includeAnswer),
        max_results: Math.min(Math.max(Number(maxResults) || 6, 1), 10),
      }),
      signal: controller.signal,
    });

    if (response.status === 401 || response.status === 403) {
      throw createSearchError(502, 'Credenciales inválidas en la API externa de búsqueda (Tavily).');
    }
    if (response.status === 429) {
      throw createSearchError(503, 'Límite de cuota excedido en la API externa de búsqueda (Tavily).');
    }
    if (!response.ok) {
      throw createSearchError(502, `Error HTTP ${response.status} en la API externa de búsqueda (Tavily).`);
    }

    const data = await response.json();
    const rawResults = Array.isArray(data?.results) ? data.results : [];

    const results = rawResults.map((item) => ({
      title: item.title || '',
      url: item.url || '',
      description: item.content || item.snippet || '',
    }));

    return {
      query,
      ...(data?.answer ? { answer: data.answer } : {}),
      results,
      total: results.length,
    };
  } catch (err) {
    if (err.name === 'AbortError') {
      throw createSearchError(504, 'Tiempo de espera agotado al consultar Tavily Search.', true);
    }
    if (err.statusCode) {
      throw err;
    }
    throw createSearchError(502, 'Error de red al consultar la API externa de búsqueda (Tavily).');
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { searchWeb, isConfigured };
