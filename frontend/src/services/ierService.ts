import { api } from './apiClient';
import { IERData } from '../types/ier';

interface APIResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
}

export const ierService = {
  async submitIER(ierData: IERData): Promise<APIResponse<IERData>> {
    try {
      const response = await api.post<APIResponse<IERData>>('/ier', ierData);
      return response.data;
    } catch (error: any) {
      if (error?.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to submit IER');
    }
  },

  async getIER(ierId: string): Promise<IERData> {
    try {
      const response = await api.get<APIResponse<IERData>>(`/ier/${ierId}`);
      if (!response.data.data) {
        throw new Error('No data received from server');
      }
      return response.data.data;
    } catch (error: any) {
      if (error?.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to fetch IER');
    }
  },

  async updateIER(ierId: string, ierData: Partial<IERData>): Promise<APIResponse<IERData>> {
    try {
      const response = await api.put<APIResponse<IERData>>(`/ier/${ierId}`, ierData);
      return response.data;
    } catch (error: any) {
      if (error?.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to update IER');
    }
  }
};