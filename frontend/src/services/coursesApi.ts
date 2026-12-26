import { apiClient, apiEndpoints } from './api';
import type { Course, CourseLifecycleStatus } from '../types';

export interface CreateCoursePayload
  extends Omit<Course, 'id' | 'enrolledCount' | 'feeHistory'> {}

export interface UpdateCoursePayload extends Partial<CreateCoursePayload> {
  feeChangeNote?: string;
}

/**
 * API-ready service layer for future Spring Boot + MySQL backend integration.
 * Base path: `${VITE_API_BASE_URL}/courses`
 */
export const coursesApi = {
  async listCourses(params?: {
    search?: string;
    status?: CourseLifecycleStatus;
    vehicleType?: Course['vehicleType'];
    pricingType?: Course['pricingType'];
    page?: number;
    size?: number;
  }): Promise<Course[]> {
    const { data } = await apiClient.get<Course[]>(apiEndpoints.courses, { params });
    return data;
  },

  async getCourseById(id: string): Promise<Course> {
    const { data } = await apiClient.get<Course>(`${apiEndpoints.courses}/${id}`);
    return data;
  },

  async createCourse(payload: CreateCoursePayload): Promise<Course> {
    const { data } = await apiClient.post<Course>(apiEndpoints.courses, payload);
    return data;
  },

  async updateCourse(id: string, payload: UpdateCoursePayload): Promise<Course> {
    const { data } = await apiClient.put<Course>(`${apiEndpoints.courses}/${id}`, payload);
    return data;
  },

  async setCourseStatus(id: string, status: CourseLifecycleStatus): Promise<Course> {
    const { data } = await apiClient.patch<Course>(`${apiEndpoints.courses}/${id}/status`, {
      status,
    });
    return data;
  },

  async deleteCourse(id: string): Promise<void> {
    await apiClient.delete(`${apiEndpoints.courses}/${id}`);
  },
};
