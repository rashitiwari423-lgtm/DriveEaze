import { apiClient } from './api';
import type { DateRangeFilter, Expense } from '../types';
import type { ExportReportType } from '../utils/analytics';

/**
 * Service stubs prepared for future Spring Boot + MySQL REST API integration.
 *
 * Planned AI Chatbot architecture (no API keys in frontend):
 * React Chat UI -> phase12Api.sendChatQuery -> Spring Boot API -> AI Service
 * -> Authorized Business Data Services -> Structured Response -> Chat UI
 */
export const phase12Api = {
  // Analytics & P&L
  fetchAnalyticsOverview: async (range: DateRangeFilter) =>
    apiClient.get('/analytics/overview', {
      params: { startDate: range.startDate, endDate: range.endDate },
    }),
  fetchProfitAndLoss: async (range: DateRangeFilter) =>
    apiClient.get('/analytics/pnl', {
      params: { startDate: range.startDate, endDate: range.endDate },
    }),
  exportReportCsv: async (reportType: ExportReportType, range: DateRangeFilter) =>
    apiClient.get(`/analytics/export/${reportType}`, {
      params: { startDate: range.startDate, endDate: range.endDate },
      responseType: 'blob',
    }),

  // Expense Management
  listExpenses: async () => apiClient.get<Expense[]>('/expenses'),
  createExpense: async (payload: Omit<Expense, 'id'>) => apiClient.post<Expense>('/expenses', payload),
  updateExpense: async (id: string, payload: Partial<Expense>) =>
    apiClient.patch<Expense>(`/expenses/${id}`, payload),
  voidExpense: async (id: string, reason: string) =>
    apiClient.post(`/expenses/${id}/void`, { reason }),

  // Read-only AI Owner Assistant (Backend enforced RBAC — aligned to ChatController)
  sendChatQuery: async (message: string) =>
    apiClient.post('/chat', { message }),
};
