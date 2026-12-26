import { apiClient, apiEndpoints } from './api';
import type {
  Booking,
  BookingHistoryEntry,
  BookingStatus,
  LessonAttendance,
  LessonType,
  ReplacementReason,
  SkillName,
  VehicleReplacementRecord,
} from '../types';

export interface CreateBookingPayload {
  learnerId: string;
  courseId?: string;
  instructorId: string;
  vehicleId: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes?: number;
  lessonType: LessonType;
  status?: BookingStatus;
  pickupLocation: string;
  notes?: string;
}

export interface UpdateBookingPayload extends Partial<CreateBookingPayload> {
  status?: BookingStatus;
}

export interface RescheduleBookingPayload {
  date: string;
  startTime: string;
  endTime: string;
  instructorId?: string;
  vehicleId?: string;
  reason?: string;
}

export interface CancelBookingPayload {
  reason: string;
}

export interface CompleteLessonPayload {
  feedback: string;
  rating: number;
  skillsPracticed: SkillName[];
  attendance: Exclude<LessonAttendance, 'Pending'>;
  attendanceNote?: string;
}

export interface ReplaceVehiclePayload {
  replacementVehicleId: string;
  reason: ReplacementReason;
  description?: string;
  location?: string;
  markOriginalAs?: 'Breakdown' | 'Maintenance' | 'keep';
}

export interface BookingConflictValidationResponse {
  valid: boolean;
  message?: string;
  conflicts?: { rule: string; message: string }[];
}

/**
 * Spring Boot + MySQL REST API-ready service layer for Booking & Scheduling.
 * The Spring Boot backend enforces final authoritative booking conflict and availability checks.
 * Base path: `${VITE_API_BASE_URL}/bookings`
 */
export const bookingsApi = {
  async listBookings(params?: {
    from?: string;
    to?: string;
    instructorId?: string;
    vehicleId?: string;
    learnerId?: string;
    status?: BookingStatus;
  }): Promise<Booking[]> {
    const { data } = await apiClient.get<Booking[]>(apiEndpoints.bookings, { params });
    return data;
  },

  async getBookingById(id: string): Promise<Booking> {
    const { data } = await apiClient.get<Booking>(`${apiEndpoints.bookings}/${id}`);
    return data;
  },

  async validateSlot(
    payload: CreateBookingPayload & { excludeBookingId?: string },
  ): Promise<BookingConflictValidationResponse> {
    const { data } = await apiClient.post<BookingConflictValidationResponse>(
      `${apiEndpoints.bookings}/validate`,
      payload,
    );
    return data;
  },

  async createBooking(payload: CreateBookingPayload): Promise<Booking> {
    const { data } = await apiClient.post<Booking>(apiEndpoints.bookings, payload);
    return data;
  },

  async updateBooking(id: string, payload: UpdateBookingPayload): Promise<Booking> {
    const { data } = await apiClient.put<Booking>(`${apiEndpoints.bookings}/${id}`, payload);
    return data;
  },

  async rescheduleBooking(id: string, payload: RescheduleBookingPayload): Promise<Booking> {
    const { data } = await apiClient.patch<Booking>(
      `${apiEndpoints.bookings}/${id}/reschedule`,
      payload,
    );
    return data;
  },

  async confirmBooking(id: string): Promise<Booking> {
    const { data } = await apiClient.patch<Booking>(`${apiEndpoints.bookings}/${id}/confirm`);
    return data;
  },

  async cancelBooking(id: string, payload: CancelBookingPayload): Promise<Booking> {
    const { data } = await apiClient.patch<Booking>(
      `${apiEndpoints.bookings}/${id}/cancel`,
      payload,
    );
    return data;
  },

  async completeLesson(id: string, payload: CompleteLessonPayload): Promise<Booking> {
    const { data } = await apiClient.patch<Booking>(
      `${apiEndpoints.bookings}/${id}/complete`,
      payload,
    );
    return data;
  },

  async getBookingHistory(id: string): Promise<BookingHistoryEntry[]> {
    const { data } = await apiClient.get<BookingHistoryEntry[]>(
      `${apiEndpoints.bookings}/${id}/history`,
    );
    return data;
  },

  async replaceBookingVehicle(
    id: string,
    payload: ReplaceVehiclePayload,
  ): Promise<Booking> {
    const { data } = await apiClient.patch<Booking>(
      `${apiEndpoints.bookings}/${id}/replace-vehicle`,
      payload,
    );
    return data;
  },

  async getReplacementHistory(id: string): Promise<VehicleReplacementRecord[]> {
    const { data } = await apiClient.get<VehicleReplacementRecord[]>(
      `${apiEndpoints.bookings}/${id}/replacements`,
    );
    return data;
  },
};
