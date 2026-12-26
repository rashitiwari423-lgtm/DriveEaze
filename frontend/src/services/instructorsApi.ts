import { apiClient, apiEndpoints } from './api';
import type {
  BlockedSlotEntry,
  Instructor,
  LeaveRequest,
  WeeklyWorkingHours,
} from '../types';

export interface CreateInstructorPayload
  extends Omit<Instructor, 'id' | 'rating' | 'blockedSlots'> {}

export interface UpdateInstructorPayload extends Partial<CreateInstructorPayload> {}

export interface CreateLeavePayload {
  instructorId: string;
  startDate: string;
  endDate: string;
  reason: string;
}

/**
 * API-ready service layer for future Spring Boot + MySQL REST backend integration.
 * Base path: `${VITE_API_BASE_URL}/instructors`
 */
export const instructorsApi = {
  async listInstructors(params?: {
    search?: string;
    status?: Instructor['status'];
    skill?: Instructor['vehicleSkills'][number];
    page?: number;
    size?: number;
  }): Promise<Instructor[]> {
    const { data } = await apiClient.get<Instructor[]>(apiEndpoints.instructors, { params });
    return data;
  },

  async getInstructorById(id: string): Promise<Instructor> {
    const { data } = await apiClient.get<Instructor>(`${apiEndpoints.instructors}/${id}`);
    return data;
  },

  async createInstructor(payload: CreateInstructorPayload): Promise<Instructor> {
    const { data } = await apiClient.post<Instructor>(apiEndpoints.instructors, payload);
    return data;
  },

  async updateInstructor(id: string, payload: UpdateInstructorPayload): Promise<Instructor> {
    const { data } = await apiClient.put<Instructor>(`${apiEndpoints.instructors}/${id}`, payload);
    return data;
  },

  async updateInstructorStatus(
    id: string,
    status: Instructor['status'],
  ): Promise<Instructor> {
    const { data } = await apiClient.patch<Instructor>(
      `${apiEndpoints.instructors}/${id}/status`,
      { status },
    );
    return data;
  },

  async updateAvailability(
    id: string,
    workingHours: WeeklyWorkingHours[],
  ): Promise<Instructor> {
    const { data } = await apiClient.put<Instructor>(
      `${apiEndpoints.instructors}/${id}/availability`,
      { workingHours },
    );
    return data;
  },

  async addBlockedSlot(
    id: string,
    slot: Omit<BlockedSlotEntry, 'id'>,
  ): Promise<BlockedSlotEntry> {
    const { data } = await apiClient.post<BlockedSlotEntry>(
      `${apiEndpoints.instructors}/${id}/blocked-slots`,
      slot,
    );
    return data;
  },

  async removeBlockedSlot(instructorId: string, slotId: string): Promise<void> {
    await apiClient.delete(
      `${apiEndpoints.instructors}/${instructorId}/blocked-slots/${slotId}`,
    );
  },

  async listLeaveRequests(instructorId?: string): Promise<LeaveRequest[]> {
    const { data } = await apiClient.get<LeaveRequest[]>(`${apiEndpoints.instructors}/leaves`, {
      params: instructorId ? { instructorId } : undefined,
    });
    return data;
  },

  async applyLeave(payload: CreateLeavePayload): Promise<LeaveRequest> {
    const { data } = await apiClient.post<LeaveRequest>(
      `${apiEndpoints.instructors}/${payload.instructorId}/leaves`,
      payload,
    );
    return data;
  },

  async reviewLeave(
    leaveId: string,
    status: 'Approved' | 'Declined',
    adminNote?: string,
  ): Promise<LeaveRequest> {
    const { data } = await apiClient.patch<LeaveRequest>(
      `${apiEndpoints.instructors}/leaves/${leaveId}`,
      { status, adminNote },
    );
    return data;
  },
};
