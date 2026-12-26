import { apiClient, apiEndpoints } from './api';
import type {
  ExpiryAlertThresholds,
  LearnerDocument,
  LicenceApplication,
  LicenceApplicationStatus,
  LicenceRenewalRecord,
  RtoAppointment,
  RtoOffice,
  RtoTestStatus,
} from '../types';

/**
 * Spring Boot REST API-ready service module for Phase 9:
 * Driving Licence & RTO Management.
 * Frontend currently runs against local state + realistic mock data.
 */
export const licencesApi = {
  // RTO Offices
  listRtos: async () => {
    const { data } = await apiClient.get<RtoOffice[]>(`${apiEndpoints.licences}/rtos`);
    return data;
  },
  createRto: async (payload: Omit<RtoOffice, 'id'>) => {
    const { data } = await apiClient.post<RtoOffice>(`${apiEndpoints.licences}/rtos`, payload);
    return data;
  },
  updateRto: async (id: string, payload: Partial<RtoOffice>) => {
    const { data } = await apiClient.patch<RtoOffice>(`${apiEndpoints.licences}/rtos/${id}`, payload);
    return data;
  },

  // Licence Applications (LL & DL)
  listApplications: async (params?: { learnerId?: string; status?: LicenceApplicationStatus }) => {
    const { data } = await apiClient.get<LicenceApplication[]>(
      `${apiEndpoints.licences}/applications`,
      { params },
    );
    return data;
  },
  createApplication: async (
    payload: Omit<LicenceApplication, 'id' | 'statusHistory' | 'updatedAt'>,
  ) => {
    const { data } = await apiClient.post<LicenceApplication>(
      `${apiEndpoints.licences}/applications`,
      payload,
    );
    return data;
  },
  updateApplicationStatus: async (
    id: string,
    payload: { status: LicenceApplicationStatus; note?: string },
  ) => {
    const { data } = await apiClient.patch<LicenceApplication>(
      `${apiEndpoints.licences}/applications/${id}/status`,
      payload,
    );
    return data;
  },
  issueLicence: async (
    id: string,
    payload: { licenceNumber: string; issueDate: string; expiryDate: string; note?: string },
  ) => {
    const { data } = await apiClient.post<LicenceApplication>(
      `${apiEndpoints.licences}/applications/${id}/issue`,
      payload,
    );
    return data;
  },

  // RTO Appointments & Tests
  listAppointments: async (params?: { rtoId?: string; date?: string; learnerId?: string }) => {
    const { data } = await apiClient.get<RtoAppointment[]>(
      `${apiEndpoints.licences}/appointments`,
      { params },
    );
    return data;
  },
  createAppointment: async (
    payload: Omit<RtoAppointment, 'id' | 'createdAt' | 'updatedAt' | 'history'>,
  ) => {
    const { data } = await apiClient.post<RtoAppointment>(
      `${apiEndpoints.licences}/appointments`,
      payload,
    );
    return data;
  },
  rescheduleAppointment: async (
    id: string,
    payload: { testDate: string; appointmentTime: string; note?: string },
  ) => {
    const { data } = await apiClient.patch<RtoAppointment>(
      `${apiEndpoints.licences}/appointments/${id}/reschedule`,
      payload,
    );
    return data;
  },
  recordAppointmentResult: async (
    id: string,
    payload: { status: RtoTestStatus; examinerNote?: string },
  ) => {
    const { data } = await apiClient.post<RtoAppointment>(
      `${apiEndpoints.licences}/appointments/${id}/result`,
      payload,
    );
    return data;
  },
  cancelAppointment: async (id: string, reason: string) => {
    const { data } = await apiClient.post<RtoAppointment>(
      `${apiEndpoints.licences}/appointments/${id}/cancel`,
      { reason },
    );
    return data;
  },

  // Document Verification
  verifyDocument: async (
    learnerId: string,
    docId: string,
    payload: { status: LearnerDocument['status']; remarks?: string },
  ) => {
    const { data } = await apiClient.patch<LearnerDocument>(
      `${apiEndpoints.learners}/${learnerId}/documents/${docId}/verify`,
      payload,
    );
    return data;
  },

  // Renewals & Expiry Alert Previews
  createRenewal: async (
    learnerId: string,
    payload: Omit<LicenceRenewalRecord, 'id' | 'recordedAt' | 'recordedBy'>,
  ) => {
    const { data } = await apiClient.post<LicenceRenewalRecord>(
      `${apiEndpoints.learners}/${learnerId}/renewals`,
      payload,
    );
    return data;
  },
  previewExpiryAlerts: async (thresholds: ExpiryAlertThresholds) => {
    const { data } = await apiClient.post<{
      count: number;
      generatedAt: string;
    }>(`${apiEndpoints.licences}/expiry-alerts/preview`, thresholds);
    return data;
  },
};
