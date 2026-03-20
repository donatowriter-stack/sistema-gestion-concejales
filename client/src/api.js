const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Error desconocido' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }

  return res.json();
}

function requestFormData(path, formData, method = 'POST') {
  return fetch(`${BASE}${path}`, {
    method,
    credentials: 'include',
    body: formData
  }).then(async res => {
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Error desconocido' }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    return res.json();
  });
}

export const api = {
  // Auth
  login: (username, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),

  // Cases
  getCases: (params = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v))
    ).toString();
    return request(`/cases${qs ? `?${qs}` : ''}`);
  },
  getCase: (id) => request(`/cases/${id}`),
  createCase: (data) =>
    request('/cases', { method: 'POST', body: JSON.stringify(data) }),
  updateCase: (id, data) =>
    request(`/cases/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteCase: (id) =>
    request(`/cases/${id}`, { method: 'DELETE' }),
  addNote: (caseId, content) =>
    request(`/cases/${caseId}/notes`, { method: 'POST', body: JSON.stringify({ content }) }),
  uploadAttachments: (caseId, files) => {
    const fd = new FormData();
    for (const f of files) fd.append('files', f);
    return requestFormData(`/cases/${caseId}/attachments`, fd);
  },

  // Users (kept for internal use)
  getUsers: () => request('/cases/meta/users'),

  // User management (admin only)
  listUsers: () => request('/users'),
  createUser: (data) =>
    request('/users', { method: 'POST', body: JSON.stringify(data) }),
  resetPassword: (id, password) =>
    request(`/users/${id}/password`, { method: 'PATCH', body: JSON.stringify({ password }) }),
  setBlocked: (id, blocked) =>
    request(`/users/${id}/block`, { method: 'PATCH', body: JSON.stringify({ blocked }) }),
  deleteUser: (id) =>
    request(`/users/${id}`, { method: 'DELETE' }),

  // Contacts
  getContacts: () => request('/contacts'),
  createContact: (data) =>
    request('/contacts', { method: 'POST', body: JSON.stringify(data) }),
  updateContact: (id, data) =>
    request(`/contacts/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteContact: (id) =>
    request(`/contacts/${id}`, { method: 'DELETE' }),
};
