import axios from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

/**
 * Centralized Axios instance prepared for Spring Boot + MySQL REST backend.
 * Currently paired with local mock services so every screen works interactively
 * without requiring the Spring Boot server to be running.
 */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('firstgear_auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Surface structured error message for UI error states
    const message =
      error?.response?.data?.message ||
      error?.message ||
      'Unable to reach FirstGear server.';
    return Promise.reject(new Error(message));
  },
);

export const apiEndpoints = {
  auth: {
    login: '/auth/login',
    forgotPassword: '/auth/forgot-password',
    resetPassword: '/auth/reset-password',
  },
  learners: '/learners',
  enquiries: '/enquiries',
  courses: '/courses',
  instructors: '/instructors',
  vehicles: '/vehicles',
  bookings: '/bookings',
  lessons: '/lessons',
  progress: '/progress',
  logbook: '/logbook',
  licences: '/licences',
  payments: '/payments',
  expenses: '/expenses',
  fraudAlerts: '/fraud-alerts',
  reports: '/reports',
  chatbot: '/chatbot/query',
};
