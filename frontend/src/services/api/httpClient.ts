import axios, { type AxiosError, type AxiosRequestConfig } from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:8080/api';

export const httpClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
  },
});

httpClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('firstgear_auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface ApiError {
  status: number;
  message: string;
}

export function normalizeApiError(error: unknown): ApiError {
  const axiosError = error as AxiosError<{ message?: string }>;
  if (axiosError?.response) {
    return {
      status: axiosError.response.status,
      message: axiosError.response.data?.message || 'Request failed on server.',
    };
  }
  return {
    status: 0,
    message: 'Backend server unreachable. Running in local workspace mode.',
  };
}

/**
 * Attempts live Spring Boot REST request when `VITE_ENABLE_LIVE_API === 'true'`,
 * otherwise serves clean deterministic mock state so UI remains fast and interactive offline.
 */
export async function requestWithFallback<T>(
  config: AxiosRequestConfig,
  mockResolver: () => T | Promise<T>
): Promise<T> {
  const useLiveApi = import.meta.env.VITE_ENABLE_LIVE_API === 'true';
  if (!useLiveApi) {
    return mockResolver();
  }
  try {
    const response = await httpClient.request<T>(config);
    return response.data;
  } catch {
    return mockResolver();
  }
}
