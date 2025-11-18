import { api } from './apiClient';
import { toast } from 'react-toastify';

export interface Notification {
  id: string;
  userId: string;
  userType: 'admin' | 'technician' | 'staff';
  title: string;
  message: string;
  relatedTo: {
    type: 'repair_request' | 'maintenance' | 'system';
    id?: string;
  };
  isRead: boolean;
  createdAt: string;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export const notificationService = {
  async getNotifications(userType: 'admin' | 'technician' | 'staff', userId: string): Promise<Notification[]> {
    try {
    const response = await api.get<ApiResponse<Notification[]>>(
      `/notifications/${userType}/${userId}`
    );
      return response.data.data;
    } catch (error: any) {
      console.error('Failed to fetch notifications:', error);
      return [];
    }
  },

  async markAsRead(notificationId: string): Promise<boolean> {
    try {
    await api.put<ApiResponse<any>>(`/notifications/${notificationId}/read`);
      return true;
    } catch (error: any) {
      console.error('Failed to mark notification as read:', error);
      return false;
    }
  },

  async markAllAsRead(userType: 'admin' | 'technician' | 'staff', userId: string): Promise<boolean> {
    try {
      await api.put<ApiResponse<any>>(`/notifications/${userType}/${userId}/read-all`);
      return true;
    } catch (error: any) {
      console.error('Failed to mark all notifications as read:', error);
      return false;
    }
  },

  // Client-side notification display
  showNotification(title: string, message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') {
    switch (type) {
      case 'success':
        toast.success(message);
        break;
      case 'warning':
        toast.warning(message);
        break;
      case 'error':
        toast.error(message);
        break;
      default:
        toast.info(message);
    }
  },

  // Mock function to simulate sending notifications (in a real app, this would be handled by the backend)
  async sendNotification(
    userType: 'admin' | 'technician' | 'staff',
    userId: string,
    title: string,
    message: string,
    relatedTo: { type: 'repair_request' | 'maintenance' | 'system'; id?: string }
  ): Promise<boolean> {
    try {
      // In a real app, this would be an API call to create a notification
      console.log(`Notification sent to ${userType} ${userId}: ${title}`);
      
      // For demo purposes, we'll show the notification locally
      this.showNotification(title, message, 'info');
      
      return true;
    } catch (error: any) {
      console.error('Failed to send notification:', error);
      return false;
    }
  }
};

export default notificationService;