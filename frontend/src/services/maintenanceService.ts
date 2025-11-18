import { api } from './apiClient';
import { Equipment } from './equipmentService';

// Response shapes from backend
interface UpcomingMaintenanceResponse {
  success: boolean;
  count: number;
  data: Equipment[];
}

interface MaintenanceSchedulesResponse {
  success: boolean;
  count: number;
  data: Equipment[];
}

interface MaintenanceMutateResponse {
  success: boolean;
  message: string;
  data: Equipment;
}

// Get upcoming maintenance (3-month window)
export const getUpcomingMaintenance = async (): Promise<UpcomingMaintenanceResponse> => {
  const response = await api.get<UpcomingMaintenanceResponse>('/maintenance/upcoming');
  return response.data;
};

// Get all maintenance schedules
export const getAllMaintenanceSchedules = async (): Promise<MaintenanceSchedulesResponse> => {
  const response = await api.get<MaintenanceSchedulesResponse>('/maintenance/schedules');
  return response.data;
};

// Schedule maintenance for equipment
export const scheduleMaintenance = async ({
  equipmentId,
  maintenanceDate,
  notes
}: {
  equipmentId: string;
  maintenanceDate: string | Date;
  notes?: string;
}): Promise<MaintenanceMutateResponse> => {
  const response = await api.post<MaintenanceMutateResponse>('/maintenance/schedule', {
    equipmentId,
    maintenanceDate,
    notes
  });
  return response.data;
};

// Complete maintenance
export const completeMaintenance = async ({
  equipmentId,
  completionDate,
  outcome,
  technician,
  notes
}: {
  equipmentId: string;
  completionDate: string | Date;
  outcome: 'successful' | 'unsuccessful';
  technician?: string;
  notes?: string;
}): Promise<MaintenanceMutateResponse> => {
  const response = await api.post<MaintenanceMutateResponse>('/maintenance/complete', {
    equipmentId,
    completionDate,
    outcome,
    technician,
    notes
  });
  return response.data;
};

// Cancel scheduled maintenance
export const cancelMaintenance = async (equipmentId: string): Promise<MaintenanceMutateResponse> => {
  const response = await api.delete<MaintenanceMutateResponse>(`/maintenance/schedule/${equipmentId}`);
  return response.data;
};