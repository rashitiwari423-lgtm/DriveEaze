import { apiClient, apiEndpoints } from './api';
import type {
  FraudAlert,
  FraudReviewStatus,
  FraudRuleConfig,
  NotificationItem,
  SharePermissions,
} from '../types';

/**
 * Service layer prepared for future Spring Boot + MySQL REST API integration.
 * In production, the backend will generate cryptographically secure share tokens,
 * enforce share permissions per request, run authoritative fraud detection rules,
 * and scope notifications by authenticated JWT role/user.
 */
export const phase11Api = {
  // Progress Sharing
  generateShareLink: async (learnerId: string, expiresAt: string, permissions: SharePermissions) =>
    apiClient.post(`/progress-share/${learnerId}/generate`, { expiresAt, permissions }),
  revokeShareLink: async (learnerId: string, reason?: string) =>
    apiClient.post(`/progress-share/${learnerId}/revoke`, { reason }),
  updateSharePermissions: async (learnerId: string, permissions: SharePermissions) =>
    apiClient.patch(`/progress-share/${learnerId}/permissions`, { permissions }),
  fetchPublicReport: async (token: string) =>
    apiClient.get(`/public/progress/${encodeURIComponent(token)}`),

  // Suspicious Activity Monitoring (Fraud Detection)
  listFraudAlerts: async () => apiClient.get<FraudAlert[]>(apiEndpoints.fraudAlerts),
  reviewFraudAlert: async (id: string, status: FraudReviewStatus, note: string) =>
    apiClient.patch(`${apiEndpoints.fraudAlerts}/${id}/review`, { status, note }),
  updateRuleConfig: async (config: FraudRuleConfig) =>
    apiClient.put(`${apiEndpoints.fraudAlerts}/rules`, config),
  triggerDetectionScan: async () =>
    apiClient.post<FraudAlert[]>(`${apiEndpoints.fraudAlerts}/scan`),

  // Notifications
  listNotifications: async () => apiClient.get<NotificationItem[]>('/notifications'),
  markRead: async (id: string) => apiClient.patch(`/notifications/${id}/read`),
  markAllRead: async () => apiClient.post('/notifications/read-all'),
  deleteNotification: async (id: string) => apiClient.delete(`/notifications/${id}`),
};
