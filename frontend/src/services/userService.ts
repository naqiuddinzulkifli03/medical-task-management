import { api } from './apiClient';

export interface Technician {
  id: string;
  name: string;
  // Future fields: skills, workload, department, etc.
}

const dummyTechnicians: Technician[] = [
  { id: 'tech1', name: 'John Technician' },
  { id: 'tech2', name: 'Sarah Engineer' },
  { id: 'tech3', name: 'Mike Specialist' },
];

export const userService = {
  /**
   * Fetches a list of available technicians.
   * Tries API first (if authenticated), falls back to dummy data.
   */
  async getTechnicians(): Promise<Technician[]> {
    try {
      const response = await api.get('/users', { params: { role: 'technician', page: 1, limit: 100 } });
      const users = (response.data && (response.data as any).users) || [];
      return users.map((u: any) => ({ id: u._id, name: u.username || u.name || u.email }));
    } catch (_) {
      // Fallback to dummy list when not authenticated or API fails
      await new Promise(resolve => setTimeout(resolve, 200));
      return dummyTechnicians;
    }
  },
};