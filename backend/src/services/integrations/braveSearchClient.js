const { env } = require('../../config/env');

const BRAVE_ENDPOINT = 'https://api.search.brave.com/res/v1/web/search';
const DEFAULT_TIMEOUT_MS = 10000;

function createSearchError(statusCode, message, isTimeout = false) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.isTimeout = isTimeout;
  return err;
}

async function searchWeb({ query, count = 5, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const apiKey = process.env.BRAVE_SEARCH_API_KEY || env.braveSearchApiKey;
  if (!apiKey) {
    throw createSearchError(503, 'La API externa de búsqueda (Brave Search) no está configurada.');
  }

  const url = `${BRAVE_ENDPOINT}?q=${encodeURIComponent(query)}&count=${Math.min(Math.max(count, 1), 10)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-Subscription-Token': apiKey,
      },
      signal: controller.signal,
    });

    if (response.status === 401 || response.status === 403) {
      throw createSearchError(502, 'Credenciales inválidas en la API externa de búsqueda.');
    }
    if (response.status === 429) {
      throw createSearchError(503, 'Límite de cuota excedido en la API externa de búsqueda.');
    }
    if (!response.ok) {
      throw createSearchError(502, `Error HTTP ${response.status} en la API externa de búsqueda.`);
    }

    const data = await response.json();
    const rawResults = data?.web?.results || [];

    return rawResults.map((item) => ({
      titulo: item.title || '',
      url_fuente: item.url || '',
      resumen_observado: item.description || '',
      publicada_en: item.page_age || null,
    }));
  } catch (err) {
    if (err.name === 'AbortError') {
      throw createSearchError(504, 'Tiempo de espera agotado al consultar Brave Search.', true);
    }
    if (err.statusCode) {
      throw err;
    }
    throw createSearchError(502, 'Error de red al consultar la API externa de búsqueda.');
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { searchWeb };
