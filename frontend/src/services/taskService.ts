import { api } from './apiClient';

export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';
export type TaskType = 'repair' | 'maintenance' | 'inspection' | 'calibration' | 'installation' | 'decommission';

export interface CreateTaskRequest {
  title: string;
  description?: string;
  type: TaskType;
  priority?: TaskPriority;
  equipmentId: string;
  assignedTo?: string | null;
  estimatedDuration?: number; // hours
  scheduledDate?: string; // ISO date
  dueDate?: string; // ISO date
}

export const taskService = {
  async createTask(data: CreateTaskRequest) {
    const response = await api.post('/tasks', data);
    return response.data;
  },

  async getTasks(params?: Record<string, any>) {
    const response = await api.get('/tasks', { params });
    return response.data;
  },

  async addNote(taskId: string, content: string) {
    const response = await api.post(`/tasks/${taskId}/notes`, { content });
    return response.data;
  }
};