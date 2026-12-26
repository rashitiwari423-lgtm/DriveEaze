import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { env } from '@/config/env';
import { clearRefreshToken, getRefreshToken, saveRefreshToken } from '@/lib/secureStorage';

/**
 * Access token lives strictly in memory to limit exposure.
 */
let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onSessionExpired: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function setSessionExpiredHandler(handler: () => void): void {
  onSessionExpired = handler;
}

export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retried?: boolean;
}

async function performSingleFlightRefresh(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const storedRefresh = await getRefreshToken();
    if (!storedRefresh) {
      return null;
    }

    try {
      const response = await axios.post<{ accessToken: string; refreshToken?: string }>(
        `${env.apiBaseUrl}/auth/refresh`,
        { refreshToken: storedRefresh },
        { timeout: 10000 }
      );
      const nextAccess = response.data.accessToken;
      setAccessToken(nextAccess);
      if (response.data.refreshToken) {
        await saveRefreshToken(response.data.refreshToken);
      }
      return nextAccess;
    } catch {
      setAccessToken(null);
      await clearRefreshToken();
      onSessionExpired?.();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetriableRequestConfig | undefined;
    // 403 must NOT log the user out; only 401 triggers single-flight refresh once.
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retried &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      originalRequest._retried = true;
      const newToken = await performSingleFlightRefresh();
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      }
    }
    return Promise.reject(error);
  }
);
