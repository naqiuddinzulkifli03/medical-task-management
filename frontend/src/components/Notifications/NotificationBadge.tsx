import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { repairService, RepairRequest } from '../../services/repairService';
import './NotificationBadge.css';

const NotificationBadge: React.FC = () => {
  const [notifications, setNotifications] = useState<RepairRequest[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const { user } = useAuth();

  const loadNotifications = async () => {
    try {
      const pendingRequests = await repairService.getPendingRepairRequests();
      const sortedRequests = pendingRequests.sort((a, b) => 
        new Date(b.submissionDate).getTime() - new Date(a.submissionDate).getTime()
      );
      setNotifications(sortedRequests.slice(0, 5)); // Show only the 5 most recent
      setUnreadCount(repairService.getUnreadCount(sortedRequests));
    } catch (error) {
      console.error('Failed to load notifications:', error);
    }
  };

  useEffect(() => {
    loadNotifications();
    // Refresh notifications every 30 seconds
    const interval = setInterval(loadNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleNotificationClick = (requestId: string) => {
    repairService.markAsRead(requestId);
    loadNotifications(); // Refresh to update unread count
    setIsOpen(false);
  };

  const getUrgencyColor = (urgency: RepairRequest['urgencyLevel']): string => {
    const colors = {
      normal: '#90c74a',
      urgent: '#f39c12',
      critical: '#e74c3c'
    };
    return colors[urgency];
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    
    if (seconds < 60) return 'just now';
    
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    
    return `${days}d ago`;
  };

  return (
    <div className="notification-badge-container">
      <button 
        className="notification-trigger"
        onClick={() => setIsOpen(!isOpen)}
      >
        <i className="fas fa-bell"></i>
        {unreadCount > 0 && (
          <span className="notification-dot" aria-hidden="true"></span>
        )}
        {unreadCount > 0 && (
          <span className="notification-count">{unreadCount}</span>
        )}
      </button>

      {isOpen && (
        <div className="notification-dropdown">
          <div className="notification-header">
            <h3>Recent Repair Requests</h3>
            <button className="close-button" onClick={() => setIsOpen(false)}>×</button>
          </div>
          
          {notifications.length === 0 ? (
            <div className="no-notifications">No new repair requests</div>
          ) : (
            <>
              {notifications.map(request => (
                <Link 
                  key={request.requestId}
                  to={`${user?.role === 'admin' ? '/admin' : user?.role === 'technician' ? '/technician' : ''}/repair-requests/${request.requestId}`}
                  className={`notification-item ${!request.read ? 'unread' : ''}`}
                  onClick={() => handleNotificationClick(request.requestId)}
                >
                  <div className="notification-content">
                    <div className="notification-title">
                      <span 
                        className="urgency-dot"
                        style={{ backgroundColor: getUrgencyColor(request.urgencyLevel) }}
                      ></span>
                      <strong>{request.requestId}</strong> - {request.hospitalName}
                    </div>
                    <div className="notification-details">
                      {request.equipmentType} - {request.urgencyLevel.toUpperCase()}
                    </div>
                    <div className="notification-time">
                      {formatTimeAgo(request.submissionDate)}
                    </div>
                  </div>
                </Link>
              ))}
              
              {(() => {
                const viewAllHref = user?.role === 'admin'
                  ? '/admin/repair-requests'
                  : user?.role === 'technician'
                  ? '/technician/repair-requests'
                  : '/notifications';
                return (
                  <Link 
                    to={viewAllHref} 
                    className="view-all-link"
                    onClick={() => setIsOpen(false)}
                  >
                    View All Requests
                  </Link>
                );
              })()}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationBadge;