const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const TOKEN_KEY = 'inframap.token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// status is 0 when no response arrived, so the outcome is unknown.
// fields maps each invalid field to its message.
export class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = Object.fromEntries(
      details.map(({ field, message: text }) => [field, text])
    );
  }
}

let handleUnauthorized = () => {};
export function onUnauthorized(handler) {
  handleUnauthorized = handler;
}

async function request(method, path, body, { anonymous = false } = {}) {
  const token = anonymous ? null : getToken();
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      0,
      'Could not reach the server. Check your connection and try again.'
    );
  }

  const json = await response.json().catch(() => null);
  if (!response.ok) {
    // Ignore a late answer for a token that has since been replaced.
    if (response.status === 401 && token && token === getToken()) {
      handleUnauthorized();
    }
    throw new ApiError(
      response.status,
      json?.message ?? 'The server returned an unexpected response.',
      json?.details
    );
  }
  // /auth endpoints return their data without the { success, data } wrapper.
  return json && 'success' in json ? json.data : json;
}

export const get = (path) => request('GET', path);
export const post = (path, body, options) =>
  request('POST', path, body, options);
export const patch = (path, body) => request('PATCH', path, body);
export const put = (path, body) => request('PUT', path, body);
export const del = (path) => request('DELETE', path);
