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
  {
    method = 'GET',
    body,
    token,
    headers = {},
    skipUnauthorizedHandler = false,
    timeoutMs = 55000,
  } = {}
) {
  const authToken = token !== undefined ? token : getStoredToken();
  const reqHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (authToken) {
    reqHeaders.Authorization = `Bearer ${authToken}`;
  }

  const controller = new AbortController();
  const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (networkErr) {
    if (networkErr?.name === 'AbortError') {
      const err = new Error(
        'La solicitud tardó demasiado (más de 55s). Intenta de nuevo en unos segundos.'
      );
      err.status = 408;
      err.isTimeout = true;
      throw err;
    }
    const err = new Error(
      'No se pudo conectar con el servidor de Órbita. Verifica que el backend esté activo.'
    );
    err.status = 0;
    err.isNetworkError = true;
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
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

export const campaignsApi = {
  list: () => api.get('/campaigns'),
  getById: (id) => api.get(`/campaigns/${id}`),
  create: (payload) => api.post('/campaigns', payload),
  update: (id, payload) => api.patch(`/campaigns/${id}`, payload),
  deleteCampaign: (id) => api.delete(`/campaigns/${id}`),
  listTasks: (id) => api.get(`/campaigns/${id}/tasks`),
  createTask: (id, payload) => api.post(`/campaigns/${id}/tasks`, payload),
  updateTask: (id, taskId, payload) => api.patch(`/campaigns/${id}/tasks/${taskId}`, payload),
  deleteTask: (id, taskId) => api.delete(`/campaigns/${id}/tasks/${taskId}`),
  listGoals: (id) => api.get(`/campaigns/${id}/goals`),
  createGoal: (id, payload) => api.post(`/campaigns/${id}/goals`, payload),
  updateGoal: (id, goalId, payload) => api.patch(`/campaigns/${id}/goals/${goalId}`, payload),
  deleteGoal: (id, goalId) => api.delete(`/campaigns/${id}/goals/${goalId}`),
  listMetrics: (id) => api.get(`/campaigns/${id}/metrics`),
  createMetric: (id, payload) => api.post(`/campaigns/${id}/metrics`, payload),
  deleteMetric: (id, metricId) => api.delete(`/campaigns/${id}/metrics/${metricId}`),
  listAlerts: (id) => api.get(`/campaigns/${id}/alerts`),
  listAnalysis: (id) => api.get(`/campaigns/${id}/analysis`),
  updateAlertStatus: (alertId, estado) => api.patch(`/alerts/${alertId}/status`, { estado }),
  getTeamWorkload: () => api.get('/campaigns/team-workload'),
  getTeamActivity: (campanaId) =>
    api.get(
      campanaId
        ? `/campaigns/team-activity?campanaId=${encodeURIComponent(campanaId)}`
        : '/campaigns/team-activity'
    ),
  commitPilot: (payload) => api.post('/campaigns/pilot-commit', payload),
};

export const brandsApi = {
  list: () => api.get('/brands'),
  create: (payload) => api.post('/brands', payload),
};

export const competitorsApi = {
  list: () => api.get('/competitors'),
  create: (payload) => api.post('/competitors', payload),
};

export const geoApi = {
  listQueries: () => api.get('/geo/queries'),
  createQuery: (payload) => api.post('/geo/queries', payload),
  updateQuery: (id, payload) => api.patch(`/geo/queries/${id}`, payload),
  deleteQuery: (id) => api.delete(`/geo/queries/${id}`),
  listExecutions: () => api.get('/geo/executions'),
  getEchoMap: () => api.get('/geo/echo-map'),
  deleteBrand: (id) => api.delete(`/geo/brands/${id}`),
  deleteCompetitor: (id) => api.delete(`/geo/competitors/${id}`),
};

export const agentsApi = {
  list: () => api.get('/agents'),
  listExecutions: () => api.get('/agents/executions'),
  runAgent: (slug, payload) => api.post(`/agents/${slug}`, payload),
  runTeamSupervision: () => api.post('/agents/team-supervision', {}),
  generateCampaignPilot: (payload) => api.post('/agents/campaign-pilot', payload),
};

export const conversationsApi = {
  list: () => api.get('/conversations'),
  create: (payload) => api.post('/conversations', payload),
  listMessages: (id) => api.get(`/conversations/${id}/messages`),
  sendMessage: (id, payload) => api.post(`/conversations/${id}/messages`, payload),
  delete: (id) => api.delete(`/conversations/${id}`),
};

export const reportsApi = {
  list: () => api.get('/reports'),
  create: (payload) => api.post('/reports', payload),
  deleteReport: (id) => api.delete(`/reports/${id}`),
};

export const governanceApi = {
  getLegal: () => api.getLegal(),
  requestDeletion: (payload) => api.requestDeletion(payload),
  getAuditLogs: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return api.get(`/governance/audit-logs${query ? `?${query}` : ''}`);
  },
};

export const organizationsApi = {
  getBrandBook: () => api.get('/organizations/brand-book'),
  updateBrandBook: (payload) => api.put('/organizations/brand-book', payload),
  uploadBrandBookPdf: (payload) => api.post('/organizations/brand-book/pdf', payload),
  listMembers: () => api.get('/organizations/members'),
  createMember: (payload) => api.post('/organizations/members', payload),
  updateMember: (userId, payload) => api.patch(`/organizations/members/${userId}`, payload),
  deleteMember: (userId) => api.delete(`/organizations/members/${userId}`),
};

export const organizationApi = organizationsApi;

export { TOKEN_KEY, USER_KEY };
