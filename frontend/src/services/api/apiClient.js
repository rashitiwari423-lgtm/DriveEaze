import { getStoredToken } from '../../utils/authStorage.js';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api').replace(/\/+$/, '');

let unauthorizedListener = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedListener = typeof handler === 'function' ? handler : null;
}

export class ApiError extends Error {
  constructor(message, { status = 0, data = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest(path, options = {}) {
  const { skipAuth = false, headers: customHeaders = {}, body, ...restOptions } = options;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const token = skipAuth ? null : getStoredToken();
  const headers = {
    Accept: 'application/json',
    ...customHeaders,
  };

  if (body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(url, {
      ...restOptions,
      headers,
      body: body !== undefined && typeof body !== 'string' ? JSON.stringify(body) : body,
    });
  } catch (networkError) {
    throw new ApiError('Unable to connect to the server. Please check that the backend is running.', {
      status: 0,
      data: { detail: networkError.message },
    });
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await response.json().catch(() => null);
  }

  if (!response.ok) {
    if (response.status === 401 && !skipAuth && unauthorizedListener) {
      unauthorizedListener();
    }

    throw new ApiError(payload?.message || `Request failed with status ${response.status}`, {
      status: response.status,
      data: payload,
    });
  }

  return payload;
}

export { API_BASE_URL };
