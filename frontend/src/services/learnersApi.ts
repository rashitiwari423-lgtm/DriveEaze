import { apiClient, apiEndpoints } from './api';
import type { Learner, LearnerDocument } from '../types';

/**
 * API-ready service module for Learner Management.
 * Ready to connect directly to the Spring Boot REST backend without changing UI components.
 */
export const learnersApi = {
  async list(): Promise<Learner[]> {
    const { data } = await apiClient.get<Learner[]>(apiEndpoints.learners);
    return data;
  },

  async getById(id: string): Promise<Learner> {
    const { data } = await apiClient.get<Learner>(`${apiEndpoints.learners}/${id}`);
    return data;
  },

  async create(
    payload: Omit<
      Learner,
      'id' | 'skills' | 'practiceTests' | 'documents' | 'freezeHistory' | 'shareConfig' | 'completedLessons'
    >,
  ): Promise<Learner> {
    const { data } = await apiClient.post<Learner>(apiEndpoints.learners, payload);
    return data;
  },

  async update(id: string, patch: Partial<Learner>): Promise<Learner> {
    const { data } = await apiClient.patch<Learner>(`${apiEndpoints.learners}/${id}`, patch);
    return data;
  },

  async addDocument(id: string, document: Omit<LearnerDocument, 'id'>): Promise<LearnerDocument> {
    const { data } = await apiClient.post<LearnerDocument>(
      `${apiEndpoints.learners}/${id}/documents`,
      document,
    );
    return data;
  },

  async deleteDocument(id: string, documentId: string): Promise<void> {
    await apiClient.delete(`${apiEndpoints.learners}/${id}/documents/${documentId}`);
  },
};
