import { apiClient, apiEndpoints } from './api';
import type { Enquiry, EnquiryStatus } from '../types';

/**
 * API-ready service module for Enquiry Management.
 * Ready to connect directly to the Spring Boot REST backend without changing UI components.
 */
export const enquiriesApi = {
  async list(): Promise<Enquiry[]> {
    const { data } = await apiClient.get<Enquiry[]>(apiEndpoints.enquiries);
    return data;
  },

  async create(payload: Omit<Enquiry, 'id' | 'createdAt' | 'followUps'>): Promise<Enquiry> {
    const { data } = await apiClient.post<Enquiry>(apiEndpoints.enquiries, payload);
    return data;
  },

  async update(id: string, patch: Partial<Enquiry>): Promise<Enquiry> {
    const { data } = await apiClient.patch<Enquiry>(`${apiEndpoints.enquiries}/${id}`, patch);
    return data;
  },

  async updateStatus(id: string, status: EnquiryStatus, trialDate?: string): Promise<Enquiry> {
    const { data } = await apiClient.patch<Enquiry>(`${apiEndpoints.enquiries}/${id}/status`, {
      status,
      trialDate,
    });
    return data;
  },

  async addFollowUp(
    id: string,
    payload: { channel: 'Phone' | 'WhatsApp' | 'Email' | 'Walk-in'; note: string; followUpDate?: string },
  ): Promise<Enquiry> {
    const { data } = await apiClient.post<Enquiry>(
      `${apiEndpoints.enquiries}/${id}/follow-ups`,
      payload,
    );
    return data;
  },

  async convertToLearner(
    id: string,
    payload: { courseId: string; instructorId: string; vehicleId: string; pickupLocation?: string },
  ): Promise<{ learnerId: string }> {
    const { data } = await apiClient.post<{ learnerId: string }>(
      `${apiEndpoints.enquiries}/${id}/convert`,
      payload,
    );
    return data;
  },
};
