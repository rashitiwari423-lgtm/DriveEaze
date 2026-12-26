import axios from 'axios';
import type { UserProfile, UserRole } from '../types';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:8080/api';

export const USE_LIVE_API = import.meta.env.VITE_ENABLE_LIVE_API === 'true';

export const AUTH_TOKEN_KEY = 'driveeaze_auth_token';

/**
 * Centralized Axios instance wired to the DriveEaze Spring Boot + MySQL REST backend.
 * Runs in interactive demo mode when VITE_ENABLE_LIVE_API is not "true".
 */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
    const message =
      error?.response?.data?.message ||
      error?.message ||
      'Unable to reach DriveEaze server.';
    return Promise.reject(new Error(message));
  },
);

export type BackendRole = 'OWNER' | 'STAFF' | 'INSTRUCTOR' | 'LEARNER';

export interface BackendUserSummary {
  id: number | string;
  name: string;
  email: string;
  phone?: string | null;
  role: BackendRole;
  active?: boolean;
}

export interface BackendAuthResponse {
  token: string;
  user: BackendUserSummary;
}

const ROLE_MAP: Record<BackendRole, UserRole> = {
  OWNER: 'owner',
  STAFF: 'staff',
  INSTRUCTOR: 'instructor',
  LEARNER: 'learner',
};

const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Owner / Admin',
  staff: 'Front Desk Staff',
  instructor: 'Instructor',
  learner: 'Learner',
};

export function mapBackendRole(role: BackendRole): UserRole {
  return ROLE_MAP[role] ?? 'learner';
}

export function mapBackendUserProfile(user: BackendUserSummary): UserProfile {
  const mappedRole = mapBackendRole(user.role);

  return {
    id: String(user.id),
    name: user.name,
    email: user.email,
    phone: user.phone ?? '',
    role: mappedRole,
    roleLabel: ROLE_LABELS[mappedRole],
  };
}

export const authApi = {
  async login(email: string, password: string): Promise<{ token: string; profile: UserProfile }> {
    const { data } = await apiClient.post<BackendAuthResponse>(apiEndpoints.auth.login, {
      email,
      password,
    });
    localStorage.setItem(AUTH_TOKEN_KEY, data.token);
    return {
      token: data.token,
      profile: mapBackendUserProfile(data.user),
    };
  },

  async me(): Promise<UserProfile> {
    const { data } = await apiClient.get<BackendUserSummary>(apiEndpoints.auth.me);
    return mapBackendUserProfile(data);
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post(apiEndpoints.auth.logout);
    } finally {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  },

  async health(): Promise<{ status: string; service?: string }> {
    const { data } = await apiClient.get<{ status: string; service?: string }>(apiEndpoints.health);
    return data;
  },
};

export const apiEndpoints = {
  auth: {
    login: '/auth/login',
    me: '/auth/me',
    logout: '/auth/logout',
    forgotPassword: '/auth/forgot-password',
    resetPassword: '/auth/reset-password',
  },
  health: '/health',
  dashboard: '/dashboard',
  learners: '/learners',
  enquiries: '/enquiries',
  courses: '/courses',
  enrollments: '/enrollments',
  instructors: '/instructors',
  vehicles: '/vehicles',
  availability: '/availability',
  bookings: '/lessons',
  lessons: '/lessons',
  progress: '/progress',
  logbook: '/logbook',
  licences: '/licences',
  payments: '/payments',
  expenses: '/expenses',
  fraudAlerts: '/fraud-alerts',
  reports: '/reports',
  chatbot: '/chat',
};
