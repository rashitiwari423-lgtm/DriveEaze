import { apiClient, apiEndpoints } from './api';
import type {
  FreezeHistoryEntry,
  FreezePolicySettings,
  FreezeReasonCategory,
  InvoiceTaxSettings,
  Payment,
  PaymentMethod,
  PaymentReminder,
  PaymentReminderChannel,
  PaymentReminderStatus,
  PaymentStatus,
} from '../types';

/**
 * Spring Boot REST API-ready service module for Phase 10:
 * Payment Management, Invoices/Receipts, Fee Reminders & Course Freeze System.
 *
 * NOTE: The frontend currently runs against local state + realistic INR mock records.
 * Manual payment entries and reminder records are demo records — no real payment
 * gateway charges or SMS/WhatsApp/email messages are dispatched.
 */
export const paymentsApi = {
  // Payments & Transactions
  listPayments: async (params?: {
    learnerId?: string;
    courseId?: string;
    status?: PaymentStatus;
    method?: PaymentMethod;
    fromDate?: string;
    toDate?: string;
  }) => {
    const { data } = await apiClient.get<Payment[]>(apiEndpoints.payments, { params });
    return data;
  },
  recordPayment: async (payload: Omit<Payment, 'id' | 'invoiceNumber'>) => {
    const { data } = await apiClient.post<Payment>(apiEndpoints.payments, payload);
    return data;
  },
  markPaymentPaid: async (id: string, payload?: { paidDate?: string; reference?: string }) => {
    const { data } = await apiClient.patch<Payment>(`${apiEndpoints.payments}/${id}/paid`, payload ?? {});
    return data;
  },
  refundPayment: async (id: string, payload: { refundAmount: number; reason: string }) => {
    const { data } = await apiClient.post<Payment>(`${apiEndpoints.payments}/${id}/refund`, payload);
    return data;
  },

  // Invoices & Receipts
  getInvoice: async (paymentId: string) => {
    const { data } = await apiClient.get<Payment>(`${apiEndpoints.payments}/${paymentId}/invoice`);
    return data;
  },
  getReceipt: async (paymentId: string) => {
    const { data } = await apiClient.get<Payment>(`${apiEndpoints.payments}/${paymentId}/receipt`);
    return data;
  },

  // Payment Reminders (mock/preview log in frontend demo)
  listReminders: async (params?: { learnerId?: string; status?: PaymentReminderStatus }) => {
    const { data } = await apiClient.get<PaymentReminder[]>(`${apiEndpoints.payments}/reminders`, {
      params,
    });
    return data;
  },
  createReminder: async (payload: {
    learnerId: string;
    paymentId?: string;
    outstandingBalance: number;
    dueDate?: string;
    channel: PaymentReminderChannel;
    messagePreview: string;
    notes?: string;
  }) => {
    const { data } = await apiClient.post<PaymentReminder>(
      `${apiEndpoints.payments}/reminders`,
      payload,
    );
    return data;
  },
  updateReminderStatus: async (id: string, status: PaymentReminderStatus, notes?: string) => {
    const { data } = await apiClient.patch<PaymentReminder>(
      `${apiEndpoints.payments}/reminders/${id}`,
      { status, notes },
    );
    return data;
  },

  // Course Freeze & Resume Requests
  listFreezeRequests: async (params?: { learnerId?: string; status?: FreezeHistoryEntry['status'] }) => {
    const { data } = await apiClient.get<FreezeHistoryEntry[]>('/course-freezes', { params });
    return data;
  },
  submitFreezeRequest: async (
    learnerId: string,
    payload: {
      reasonCategory: FreezeReasonCategory;
      reason: string;
      additionalNotes?: string;
      startDate: string;
      expectedResumeDate: string;
      supportingDocumentName?: string;
      supportingDocumentSize?: string;
    },
  ) => {
    const { data } = await apiClient.post<FreezeHistoryEntry>(
      `${apiEndpoints.learners}/${learnerId}/freeze-requests`,
      payload,
    );
    return data;
  },
  decideFreezeRequest: async (
    learnerId: string,
    freezeId: string,
    payload: { decision: 'Approved' | 'Rejected'; actualStartDate?: string; note: string },
  ) => {
    const { data } = await apiClient.post<FreezeHistoryEntry>(
      `${apiEndpoints.learners}/${learnerId}/freeze-requests/${freezeId}/decision`,
      payload,
    );
    return data;
  },
  requestCourseResume: async (learnerId: string, payload?: { note?: string }) => {
    const { data } = await apiClient.post<FreezeHistoryEntry>(
      `${apiEndpoints.learners}/${learnerId}/resume-requests`,
      payload ?? {},
    );
    return data;
  },
  decideCourseResume: async (
    learnerId: string,
    freezeId: string,
    payload: { decision: 'Approved' | 'Rejected'; actualResumeDate?: string; note: string },
  ) => {
    const { data } = await apiClient.post<FreezeHistoryEntry>(
      `${apiEndpoints.learners}/${learnerId}/resume-requests/${freezeId}/decision`,
      payload,
    );
    return data;
  },

  // Policies & Optional Invoice Tax Config
  updatePolicies: async (payload: {
    freezePolicy?: FreezePolicySettings;
    invoiceTax?: InvoiceTaxSettings;
  }) => {
    const { data } = await apiClient.put('/settings/finance-policies', payload);
    return data;
  },
};
