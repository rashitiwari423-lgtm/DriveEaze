import { apiClient, apiEndpoints } from './api';
import type {
  BlockedSlotEntry,
  Booking,
  BreakdownRecord,
  MaintenanceRecord,
  MaintenanceStatus,
  Vehicle,
  VehicleDocument,
  VehicleStatus,
  VehicleType,
} from '../types';

export interface CreateVehiclePayload
  extends Omit<Vehicle, 'id' | 'documents' | 'maintenanceHistory' | 'breakdownHistory' | 'blockedSlots'> {}

export interface UpdateVehiclePayload extends Partial<CreateVehiclePayload> {}

export interface ScheduleMaintenancePayload extends Omit<MaintenanceRecord, 'id'> {}

export interface ReportBreakdownPayload {
  issue: string;
  location: string;
  date?: string;
  time?: string;
  maintenanceAction?: string;
  repairCost?: number;
  affectedLessonId?: string;
  replacementVehicleId?: string;
}

/**
 * Spring Boot + MySQL REST API-ready service layer for Vehicle Management.
 * Base path: `${VITE_API_BASE_URL}/vehicles`
 */
export const vehiclesApi = {
  async listVehicles(params?: {
    search?: string;
    status?: VehicleStatus;
    vehicleType?: VehicleType;
    transmission?: Vehicle['transmission'];
    page?: number;
    size?: number;
  }): Promise<Vehicle[]> {
    const { data } = await apiClient.get<Vehicle[]>(apiEndpoints.vehicles, { params });
    return data;
  },

  async getVehicleById(id: string): Promise<Vehicle> {
    const { data } = await apiClient.get<Vehicle>(`${apiEndpoints.vehicles}/${id}`);
    return data;
  },

  async createVehicle(payload: CreateVehiclePayload): Promise<Vehicle> {
    const { data } = await apiClient.post<Vehicle>(apiEndpoints.vehicles, payload);
    return data;
  },

  async updateVehicle(id: string, payload: UpdateVehiclePayload): Promise<Vehicle> {
    const { data } = await apiClient.put<Vehicle>(`${apiEndpoints.vehicles}/${id}`, payload);
    return data;
  },

  async updateVehicleStatus(id: string, status: VehicleStatus): Promise<Vehicle> {
    const { data } = await apiClient.patch<Vehicle>(`${apiEndpoints.vehicles}/${id}/status`, {
      status,
    });
    return data;
  },

  async deleteVehicle(id: string): Promise<void> {
    await apiClient.delete(`${apiEndpoints.vehicles}/${id}`);
  },

  async addDocument(
    vehicleId: string,
    document: Omit<VehicleDocument, 'id'>,
  ): Promise<VehicleDocument> {
    const { data } = await apiClient.post<VehicleDocument>(
      `${apiEndpoints.vehicles}/${vehicleId}/documents`,
      document,
    );
    return data;
  },

  async removeDocument(vehicleId: string, documentId: string): Promise<void> {
    await apiClient.delete(`${apiEndpoints.vehicles}/${vehicleId}/documents/${documentId}`);
  },

  async scheduleOrLogMaintenance(
    vehicleId: string,
    payload: ScheduleMaintenancePayload,
  ): Promise<MaintenanceRecord> {
    const { data } = await apiClient.post<MaintenanceRecord>(
      `${apiEndpoints.vehicles}/${vehicleId}/maintenance`,
      payload,
    );
    return data;
  },

  async updateMaintenanceStatus(
    vehicleId: string,
    maintenanceId: string,
    status: MaintenanceStatus,
  ): Promise<MaintenanceRecord> {
    const { data } = await apiClient.patch<MaintenanceRecord>(
      `${apiEndpoints.vehicles}/${vehicleId}/maintenance/${maintenanceId}`,
      { status },
    );
    return data;
  },

  async reportBreakdown(
    vehicleId: string,
    payload: ReportBreakdownPayload,
  ): Promise<BreakdownRecord> {
    const { data } = await apiClient.post<BreakdownRecord>(
      `${apiEndpoints.vehicles}/${vehicleId}/breakdowns`,
      payload,
    );
    return data;
  },

  async resolveBreakdown(
    vehicleId: string,
    breakdownId: string,
    payload?: { maintenanceAction?: string; repairCost?: number },
  ): Promise<BreakdownRecord> {
    const { data } = await apiClient.patch<BreakdownRecord>(
      `${apiEndpoints.vehicles}/${vehicleId}/breakdowns/${breakdownId}/resolve`,
      payload,
    );
    return data;
  },

  async addBlockedSlot(
    vehicleId: string,
    slot: Omit<BlockedSlotEntry, 'id'>,
  ): Promise<BlockedSlotEntry> {
    const { data } = await apiClient.post<BlockedSlotEntry>(
      `${apiEndpoints.vehicles}/${vehicleId}/blocked-slots`,
      slot,
    );
    return data;
  },

  async removeBlockedSlot(vehicleId: string, slotId: string): Promise<void> {
    await apiClient.delete(`${apiEndpoints.vehicles}/${vehicleId}/blocked-slots/${slotId}`);
  },

  async getCompatibleReplacements(
    vehicleId: string,
    params?: { bookingId?: string; date?: string; startTime?: string; endTime?: string },
  ): Promise<Vehicle[]> {
    const { data } = await apiClient.get<Vehicle[]>(
      `${apiEndpoints.vehicles}/${vehicleId}/compatible-replacements`,
      { params },
    );
    return data;
  },

  async getAffectedBookings(vehicleId: string): Promise<Booking[]> {
    const { data } = await apiClient.get<Booking[]>(
      `${apiEndpoints.vehicles}/${vehicleId}/affected-bookings`,
    );
    return data;
  },
};
