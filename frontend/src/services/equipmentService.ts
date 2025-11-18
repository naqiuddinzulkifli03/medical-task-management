import { api } from './apiClient';

export interface Equipment {
  _id: string;
  name: string;
  serialNumber: string;
  model: string;
  manufacturer: string;
  department: string;
  purchaseDate: string;
  lastMaintenanceDate?: string;
  nextMaintenanceDate: string;
  status: 'operational' | 'under_maintenance' | 'needs_repair' | 'out_of_service';
  location: string;
  specifications?: { [key: string]: string };
  maintenanceHistory?: string[];
  documents?: {
    type: 'manual' | 'warranty' | 'certificate' | 'other';
    url: string;
    name: string;
    uploadDate: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface EquipmentFilters {
  department?: string;
  status?: string;
  manufacturer?: string;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CreateEquipmentData {
  name: string;
  serialNumber: string;
  model: string;
  manufacturer: string;
  department: string;
  purchaseDate: string;
  nextMaintenanceDate: string;
  location: string;
  specifications?: { [key: string]: string };
}

export interface UpdateEquipmentData extends Partial<CreateEquipmentData> {
  status?: Equipment['status'];
  lastMaintenanceDate?: string;
}

// Get all equipment with filters
export interface EquipmentListResponse {
  data: Equipment[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
}

export const getAllEquipment = async (filters: EquipmentFilters = {}): Promise<EquipmentListResponse> => {
  try {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== '') {
        params.append(key, value.toString());
      }
    });

    const response = await api.get<EquipmentListResponse>(`/equipment?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error fetching equipment:', error);
    throw error;
  }
};

// Get equipment by ID
export const getEquipmentById = async (id: string): Promise<{ data: Equipment }> => {
  try {
    const response = await api.get<{ data: Equipment }>(`/equipment/${id}`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error fetching equipment:', error);
    throw error;
  }
};

// Create new equipment
export const createEquipment = async (data: CreateEquipmentData) => {
  try {
    const response = await api.post('/equipment', data);
    return response.data;
  } catch (error) {
    console.error('Error creating equipment:', error);
    throw error;
  }
};

// Update equipment
export const updateEquipment = async (id: string, data: UpdateEquipmentData) => {
  try {
    const response = await api.put(`/equipment/${id}`, data);
    return response.data;
  } catch (error) {
    console.error('Error updating equipment:', error);
    throw error;
  }
};

// Delete equipment
export const deleteEquipment = async (id: string) => {
  try {
    const response = await api.delete(`/equipment/${id}`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error deleting equipment:', error);
    throw error;
  }
};

// Get equipment statistics
export const getEquipmentStats = async () => {
  try {
    const response = await api.get(`/equipment/stats`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error fetching equipment stats:', error);
    throw error;
  }
};

// Get equipment maintenance history
export const getEquipmentMaintenanceHistory = async (
  id: string
): Promise<{ data: Array<any> }> => {
  try {
    const response = await api.get<{ data: Array<any> }>(
      `/equipment/${id}/maintenance-history`,
      {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      }
    );
    return response.data;
  } catch (error) {
    console.error('Error fetching maintenance history:', error);
    throw error;
  }
};

// Upload equipment document
export const uploadEquipmentDocument = async (id: string, file: File, type: string, name: string) => {
  try {
    const formData = new FormData();
    formData.append('document', file);
    formData.append('type', type);
    formData.append('name', name);

    const response = await api.post(`/equipment/${id}/documents`, formData, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error uploading document:', error);
    throw error;
  }
};

// Delete equipment document
export const deleteEquipmentDocument = async (id: string, documentId: string) => {
  try {
    const response = await api.delete(`/equipment/${id}/documents/${documentId}`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error deleting document:', error);
    throw error;
  }
};

// Search equipment
export const searchEquipment = async (query: string) => {
  try {
    const response = await api.get('/equipment/search', { params: { q: encodeURIComponent(query) } });
    return response.data;
  } catch (error) {
    console.error('Error searching equipment:', error);
    throw error;
  }
};

// Get departments list
export const getDepartments = async (): Promise<{ data: string[] }> => {
  try {
    const response = await api.get<{ data: string[] }>(`/equipment/departments`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error fetching departments:', error);
    throw error;
  }
};

// Get manufacturers list
export const getManufacturers = async (): Promise<{ data: string[] }> => {
  try {
    const response = await api.get<{ data: string[] }>(`/equipment/manufacturers`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error fetching manufacturers:', error);
    throw error;
  }
};