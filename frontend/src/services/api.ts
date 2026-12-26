import axios, { AxiosError } from 'axios';

export const AUTH_TOKEN_KEY = 'firstgear_auth_token';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

type UnauthorizedCallback = () => void;
let onUnauthorized: UnauthorizedCallback | null = null;

export function setUnauthorizedCallback(cb: UnauthorizedCallback | null) {
  onUnauthorized = cb;
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Centralized Axios instance connected to the live Spring Boot + MySQL REST backend.
 */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string; error?: string; fieldErrors?: Record<string, string> }>) => {
    const status = error.response?.status ?? 0;
    const data = error.response?.data;
    const url = error.config?.url ?? '';

    const fieldMsg = data?.fieldErrors
      ? Object.values(data.fieldErrors).filter(Boolean).join('; ')
      : undefined;

    const message =
      data?.message ||
      fieldMsg ||
      data?.error ||
      (status === 0
        ? 'Unable to reach DriveEaze backend server.'
        : status === 401
          ? 'Invalid credentials or session expired.'
          : status === 403
            ? 'Access denied.'
            : error.message || 'Request failed.');

    if (status === 401 && !url.includes('/auth/login')) {
      setStoredToken(null);
      if (onUnauthorized) onUnauthorized();
    }

    return Promise.reject(new Error(message));
  },
);

export const apiEndpoints = {
  health: '/health',
  auth: {
    login: '/auth/login',
    signup: '/auth/signup',
    register: '/auth/register',
    me: '/auth/me',
    logout: '/auth/logout',
  },
  learners: '/learners',
  enquiries: '/enquiries',
  courses: '/courses',
  enrollments: '/enrollments',
  instructors: '/instructors',
  vehicles: '/vehicles',
  bookings: '/lessons',
  lessons: '/lessons',
  progress: '/learners',
  logbook: '/learners',
  licences: '/licences',
  rtoTests: '/rto-tests',
  payments: '/payments',
  freezes: '/freezes',
  progressShare: '/progress-share',
  sharedProgress: '/shared/progress',
  expenses: '/expenses',
  fraudAlerts: '/fraud-alerts',
  dashboard: '/dashboard',
  reports: '/reports',
  notifications: '/notifications',
  chatbot: '/chat',
};
