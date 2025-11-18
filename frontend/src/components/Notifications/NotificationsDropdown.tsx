import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import './NotificationsDropdown.css';
import { useAuth } from '../../context/AuthContext';

interface RepairRequest {
  id: string;
  hospitalName: string;
  equipmentType: string;
  urgencyLevel: 'normal' | 'urgent' | 'critical';
  submissionDate: Date;
}

interface NotificationsDropdownProps {
  isOpen: boolean;
  onClose: () => void;
}

const NotificationsDropdown: React.FC<NotificationsDropdownProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  // Mock data - replace with API calls
  const [notifications] = useState<RepairRequest[]>([
    {
      id: 'REQ-001',
      hospitalName: 'General Hospital',
      equipmentType: 'endoscopy',
      urgencyLevel: 'urgent',
      submissionDate: new Date()
    },
    {
      id: 'REQ-002',
      hospitalName: 'City Medical Center',
      equipmentType: 'xray',
      urgencyLevel: 'critical',
      submissionDate: new Date(Date.now() - 24 * 60 * 60 * 1000)
    }
  ]);

  const getUrgencyDot = (urgency: RepairRequest['urgencyLevel']) => {
    const colors = {
      normal: '#3b82f6',
      urgent: '#f97316',
      critical: '#ef4444'
    };
    return colors[urgency];
  };

  const formatDate = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 60) {
      return `${minutes} minutes ago`;
    } else if (hours < 24) {
      return `${hours} hours ago`;
    } else {
      return `${days} days ago`;
    }
  };

  if (!isOpen) return null;

  const viewAllHref = user?.role === 'admin'
    ? '/admin/repair-requests'
    : user?.role === 'technician'
    ? '/technician/repair-requests'
    : '/notifications';

  return (
    <div className="notifications-dropdown">
      <div className="notifications-header">
        <h3>Notifications</h3>
        <button className="close-button" onClick={onClose}>&times;</button>
      </div>
      
      <div className="notifications-list">
        {notifications.length === 0 ? (
          <div className="no-notifications">
            No new notifications
          </div>
        ) : (
          notifications.map(notification => (
            <Link 
              key={notification.id}
              to="/notifications"
              className="notification-item"
              onClick={onClose}
            >
              <div className="notification-dot" style={{ backgroundColor: getUrgencyDot(notification.urgencyLevel) }} />
              <div className="notification-content">
                <p className="notification-title">
                  New repair request from {notification.hospitalName}
                </p>
                <p className="notification-details">
                  {notification.equipmentType} - {notification.urgencyLevel.toUpperCase()}
                </p>
                <span className="notification-time">
                  {formatDate(notification.submissionDate)}
                </span>
              </div>
            </Link>
          ))
        )}
      </div>
      
      <div className="notifications-footer">
        <Link to={viewAllHref} className="view-all" onClick={onClose}>
          View All Requests
        </Link>
      </div>
    </div>
  );
};

export default NotificationsDropdown;