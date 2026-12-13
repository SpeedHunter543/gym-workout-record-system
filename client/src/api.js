const TOKEN_KEY = 'ironlog_token';

// Empty = same origin (Vite dev proxy, the Node web server, or the Vercel rewrite in vercel.json).
// Set VITE_API_URL (e.g. https://my-api.onrender.com) to call the API directly instead.
export const API_BASE = ((import.meta.env && import.meta.env.VITE_API_URL) || '').replace(/\/$/, '');

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/** Small fetch wrapper: JSON in/out, bearer token, consistent errors. */
export async function request(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${API_BASE}/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/login')) {
      tokenStore.clear();
      window.dispatchEvent(new Event('ironlog:logout'));
    }
    const detail = Array.isArray(data.details) ? data.details[0]?.message : null;
    throw new ApiError(detail || data.error || `Request failed (${res.status})`, res.status, data.details);
  }
  return data;
}

export const api = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  register: (name, email, password) => request('/auth/register', { method: 'POST', body: { name, email, password } }),
  me: () => request('/auth/me'),
  updateMe: (body) => request('/auth/me', { method: 'PUT', body }),
  deleteMe: () => request('/auth/me', { method: 'DELETE' }),

  exercises: (params = {}) => request(`/exercises?${new URLSearchParams(params)}`),
  exerciseMeta: () => request('/exercises/meta'),
  createExercise: (body) => request('/exercises', { method: 'POST', body }),
  updateExercise: (id, body) => request(`/exercises/${id}`, { method: 'PUT', body }),
  deleteExercise: (id) => request(`/exercises/${id}`, { method: 'DELETE' }),

  workouts: (params = {}) => request(`/workouts?${new URLSearchParams(params)}`),
  workout: (id) => request(`/workouts/${id}`),
  createWorkout: (body) => request('/workouts', { method: 'POST', body }),
  updateWorkout: (id, body) => request(`/workouts/${id}`, { method: 'PUT', body }),
  deleteWorkout: (id) => request(`/workouts/${id}`, { method: 'DELETE' }),

  goals: () => request('/goals'),
  createGoal: (body) => request('/goals', { method: 'POST', body }),
  updateGoal: (id, body) => request(`/goals/${id}`, { method: 'PUT', body }),
  deleteGoal: (id) => request(`/goals/${id}`, { method: 'DELETE' }),

  summary: () => request('/stats/summary'),
  progress: (exerciseId) => request(`/stats/progress/${exerciseId}`),
  leaderboard: () => request('/stats/leaderboard'),
  activity: () => request('/stats/activity'),
};
