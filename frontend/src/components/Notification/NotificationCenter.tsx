import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { notificationService, Notification } from '../../services/notificationService';
import './NotificationCenter.css';

interface NotificationCenterProps {
  userType: 'admin' | 'technician' | 'staff';
  userId: string;
}

const NotificationCenter: React.FC<NotificationCenterProps> = ({ userType, userId }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    fetchNotifications();
    
    // Poll for new notifications every 30 seconds
    const interval = setInterval(fetchNotifications, 30000);
    
    return () => clearInterval(interval);
  }, [userType, userId]);

  const fetchNotifications = async () => {
    const data = await notificationService.getNotifications(userType, userId);
    setNotifications(data);
    setUnreadCount(data.filter(notification => !notification.isRead).length);
  };

  const toggleNotificationCenter = () => {
    setIsOpen(!isOpen);
  };

  const handleNotificationClick = async (notification: Notification) => {
    // Mark as read
    if (!notification.isRead) {
      await notificationService.markAsRead(notification.id);
      fetchNotifications();
    }
    
    // Navigate based on notification type
    if (notification.relatedTo.type === 'repair_request' && notification.relatedTo.id) {
      if (userType === 'admin') {
        navigate(`/admin/repair-requests/${notification.relatedTo.id}`);
      } else if (userType === 'technician') {
        navigate(`/technician/repair-requests/${notification.relatedTo.id}`);
      } else {
        navigate(`/repair-requests/${notification.relatedTo.id}`);
      }
    }
    
    setIsOpen(false);
  };

  const markAllAsRead = async () => {
    await notificationService.markAllAsRead(userType, userId);
    fetchNotifications();
  };

  return (
    <div className="notification-center">
      <button 
        className="notification-bell" 
        onClick={toggleNotificationCenter}
        aria-label="Notifications"
      >
        <i className="fas fa-bell"></i>
        {unreadCount > 0 && (
          <span className="notification-badge">{unreadCount}</span>
        )}
      </button>
      
      {isOpen && (
        <div className="notification-dropdown">
          <div className="notification-header">
            <h3>Notifications</h3>
            {notifications.length > 0 && (
              <button 
                className="mark-all-read"
                onClick={markAllAsRead}
              >
                Mark all as read
              </button>
            )}
          </div>
          
          <div className="notification-list">
            {notifications.length === 0 ? (
              <div className="no-notifications">
                No notifications
              </div>
            ) : (
              notifications.map(notification => (
                <div 
                  key={notification.id} 
                  className={`notification-item ${!notification.isRead ? 'unread' : ''}`}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div className="notification-title">{notification.title}</div>
                  <div className="notification-message">{notification.message}</div>
                  <div className="notification-time">
                    {new Date(notification.createdAt).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationCenter;