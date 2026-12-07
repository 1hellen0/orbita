const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3001/api').replace(/\/+$/, '');
const TOKEN_KEY = 'orbita_token';
const USER_KEY = 'orbita_user';

let onUnauthorizedCallback = null;

export function setOnUnauthorized(cb) {
  onUnauthorizedCallback = cb;
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearSessionStorage() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiRequest(
  path,
  { method = 'GET', body, token, headers = {}, skipUnauthorizedHandler = false } = {}
) {
  const authToken = token !== undefined ? token : getStoredToken();
  const reqHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (authToken) {
    reqHeaders.Authorization = `Bearer ${authToken}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (_networkErr) {
    const err = new Error(
      'No se pudo conectar con el servidor de Órbita. Verifica que el backend esté activo.'
    );
    err.status = 0;
    err.isNetworkError = true;
    throw err;
  }

  let data = null;
  try {
    data = await response.json();
  } catch (_err) {
    data = null;
  }

  if (response.status === 401 && authToken && !skipUnauthorizedHandler) {
    clearSessionStorage();
    if (typeof onUnauthorizedCallback === 'function') {
      onUnauthorizedCallback();
    }
  }

  if (!response.ok) {
    const err = new Error(data?.error || `Error HTTP ${response.status}`);
    err.status = response.status;
    err.details = data?.details || null;
    throw err;
  }

  return data;
}

export const api = {
  get: (path, opts) => apiRequest(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => apiRequest(path, { ...opts, method: 'POST', body }),
  patch: (path, body, opts) => apiRequest(path, { ...opts, method: 'PATCH', body }),
  delete: (path, opts) => apiRequest(path, { ...opts, method: 'DELETE' }),
  getLegal: () => apiRequest('/governance/legal', { method: 'GET', token: null }),
  requestDeletion: ({ password, motivo }) =>
    apiRequest('/governance/deletion-requests', {
      method: 'POST',
      body: { password, motivo },
      skipUnauthorizedHandler: true,
    }),
};

export { TOKEN_KEY, USER_KEY };
