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
  // Progress Sharing (aligned to Spring Boot ProgressShareController)
  generateShareLink: async (learnerId: string, expiryDays?: number) =>
    apiClient.post(`/learners/${learnerId}/progress-share`, { expiryDays }),
  revokeShareLink: async (shareId: string) =>
    apiClient.patch(`/progress-share/${shareId}/revoke`),
  updateSharePermissions: async (learnerId: string, permissions: SharePermissions) =>
    apiClient.patch(`/learners/${learnerId}/progress-share`, { permissions }),
  fetchPublicReport: async (token: string) =>
    apiClient.get(`/shared/progress/${encodeURIComponent(token)}`),

  // Suspicious Activity Monitoring (Fraud Detection)
  listFraudAlerts: async () => apiClient.get<FraudAlert[]>(apiEndpoints.fraudAlerts),
  reviewFraudAlert: async (id: string, status: FraudReviewStatus, note: string) =>
    apiClient.patch(`${apiEndpoints.fraudAlerts}/${id}/review`, { status, note }),
  updateRuleConfig: async (config: FraudRuleConfig) =>
    apiClient.put(`${apiEndpoints.fraudAlerts}/rules`, config),
  triggerDetectionScan: async () =>
    apiClient.post<FraudAlert[]>(`${apiEndpoints.fraudAlerts}/scan`),

  // Notifications (aligned to Spring Boot NotificationController)
  listNotifications: async () => apiClient.get<NotificationItem[]>('/notifications/me'),
  markRead: async (id: string) => apiClient.patch(`/notifications/${id}/read`),
  markAllRead: async () => apiClient.post('/notifications/read-all'),
  deleteNotification: async (id: string) => apiClient.delete(`/notifications/${id}`),
};
