import { apiRequest } from '../api/apiClient.js';

export function loginRequest({ email, password }) {
  return apiRequest('/auth/login', {
    method: 'POST',
    skipAuth: true,
    body: { email, password },
  });
}

export function fetchCurrentUserRequest() {
  return apiRequest('/auth/me', {
    method: 'GET',
  });
}

export function logoutRequest() {
  return apiRequest('/auth/logout', {
    method: 'POST',
  });
}

export function registerUserRequest(payload) {
  return apiRequest('/auth/register', {
    method: 'POST',
    body: payload,
  });
}

export function verifyRoleAreaAccess(endpointPath) {
  return apiRequest(endpointPath, {
    method: 'GET',
  });
}
