// Thin client for the FastAPI backend. All requests carry an anonymous session id
// kept in localStorage, which scopes "My Trips" to this browser.

const SESSION_KEY = 'travel-agent-session'

export function getSessionId() {
  let id = localStorage.getItem(SESSION_KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(SESSION_KEY, id)
  }
  return id
}

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

function describe(detail) {
  if (!detail) return null
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail
      .map((d) => (d.loc ? `${d.loc.filter((p) => p !== 'body').join('.')}: ${d.msg}` : d.msg))
      .join('\n')
  }
  return JSON.stringify(detail)
}

async function request(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: {
        'X-Session-Id': getSessionId(),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError('Could not reach the server. Is the API running on port 8000?', 0)
  }

  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const detail = data?.detail
    throw new ApiError(describe(detail) || `Request failed (${res.status})`, res.status, detail)
  }
  return data
}

export const api = {
  health: () => request('/health'),
  listPlans: () => request('/plans'),
  getPlan: (threadId) => request(`/plans/${threadId}`),
  createPlan: (text) => request('/plans', { method: 'POST', body: { request: text } }),
  approvePlan: (threadId, plan) =>
    request(`/plans/${threadId}/approve`, { method: 'POST', body: { plan } }),
  rejectPlan: (threadId) => request(`/plans/${threadId}/reject`, { method: 'POST' }),
  saveSelections: (threadId, selections) =>
    request(`/plans/${threadId}/selections`, { method: 'PUT', body: selections }),
  deletePlan: (threadId) => request(`/plans/${threadId}`, { method: 'DELETE' }),
}
