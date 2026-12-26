import { apiRequest } from './apiClient.js';

export function fetchBackendHealth() {
  return apiRequest('/health', { method: 'GET', skipAuth: true });
}
