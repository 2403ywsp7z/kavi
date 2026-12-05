const BASE = (import.meta.env.VITE_API_BASE || 'http://localhost:8000').replace(/\/$/, '');

async function call(path, method = 'GET', body) {
  let response;
  try {
    const token = localStorage.getItem('kavi-workspace-token');
    response = await fetch(`${BASE}${path}`, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Kavi services are unavailable. Check that the backend is running.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const fieldErrors = data.errors?.map((error) => `${error.loc?.join('.')}: ${error.msg}`).join('; ');
    const error = new Error(fieldErrors || data.detail || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function queryString(values = {}) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `?${query}` : '';
}

export const api = {
  health: () => call('/health'),
  businessConfig: () => call('/api/v1/business/config'),
  reply: (language, history) => call('/api/v1/voice/reply', 'POST', { language, history }),
  notes: (language, transcript) => call('/api/v1/voice/notes', 'POST', { language, transcript }),
  appointments: (filters) => call(`/api/v1/appointments${queryString(filters)}`),
  availability: (date, slotMinutes = 30) => call(`/api/v1/appointments/availability${queryString({ date, slot_minutes: slotMinutes })}`),
  book: (payload) => call('/api/v1/appointments', 'POST', payload),
  reschedule: (id, payload) => call(`/api/v1/appointments/${id}/reschedule`, 'PATCH', payload),
  cancel: (id) => call(`/api/v1/appointments/${id}/cancel`, 'PATCH', {}),
  meetings: (filters) => call(`/api/v1/meetings${queryString(filters)}`),
  createMeeting: (payload) => call('/api/v1/meetings', 'POST', payload),
  updateMeeting: (id, payload) => call(`/api/v1/meetings/${id}`, 'PATCH', payload),
  completeMeeting: (id, payload) => call(`/api/v1/meetings/${id}/complete`, 'POST', payload || {}),
  finalizeMeeting: (payload) => call('/api/v1/voice/meeting/finalize', 'POST', payload),
  planner: (day = 'today') => call(`/api/v1/planner/${day}`),
  plannerPreview: (day = 'today') => call(`/api/v1/voice/plan/${day}`),
  analyticsOverview: () => call('/api/v1/analytics/overview'),
  analyticsMetrics: (timeframe = '7d') => call(`/api/v1/analytics/metrics${queryString({ timeframe })}`),
  analyticsSessions: (limit = 50) => call(`/api/v1/analytics/sessions${queryString({ limit })}`),
  handoffs: (status = 'open') => call(`/api/v1/handoffs${queryString({ status })}`),
  updateHandoff: (id, status) => call(`/api/v1/handoffs/${id}`, 'PATCH', { status }),
};

export { BASE as KAVI_API_BASE };
