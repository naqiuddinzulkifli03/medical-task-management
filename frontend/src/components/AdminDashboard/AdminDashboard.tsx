import React, { useState } from 'react';
import './AdminDashboard.css';
import IERForm from '../IER/IERForm';
import IERPreview from '../IER/IERPreview';
import { ierService } from '../../services/ierService';
import { IERData } from '../../types/ier';
import { toast } from 'react-toastify';
import { validateIERData } from '../../validation/ierValidation';

interface RepairRequest {
  id: string;
  hospitalName: string;
  departmentName: string;
  equipmentType: string;
  modelNumber: string;
  serialNumber: string;
  urgencyLevel: 'normal' | 'urgent' | 'critical';
  submissionDate: Date;
  status: 'pending' | 'in_progress' | 'completed' | 'waiting_for_parts';
  problemDescription: string;
  contactPerson: string;
  contactNumber: string;
}

const AdminDashboard: React.FC = () => {
  // Mock data - replace with API calls
  const [requests, setRequests] = useState<RepairRequest[]>([
    {
      id: 'REQ-001',
      hospitalName: 'General Hospital',
      departmentName: 'Gastroenterology',
      equipmentType: 'endoscopy',
      modelNumber: 'EN-2023',
      serialNumber: 'SN-12345',
      urgencyLevel: 'urgent',
      submissionDate: new Date(),
      status: 'pending',
      problemDescription: 'Display malfunction and image quality issues',
      contactPerson: 'Dr. Smith',
      contactNumber: '123-456-7890'
    },
    {
      id: 'REQ-002',
      hospitalName: 'City Medical Center',
      departmentName: 'Surgery',
      equipmentType: 'endoscopy',
      modelNumber: 'EN-2022',
      serialNumber: 'SN-67890',
      urgencyLevel: 'critical',
      submissionDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
      status: 'pending',
      problemDescription: 'Complete system failure during procedure',
      contactPerson: 'Dr. Johnson',
      contactNumber: '098-765-4321'
    }
  ]);

  const [notifications, setNotifications] = useState([
    {
      id: 1,
      type: 'new_request',
      message: 'New repair request from General Hospital',
      time: new Date(),
      read: false
    },
    {
      id: 2,
      type: 'urgent',
      message: 'Critical repair needed at City Medical Center',
      time: new Date(Date.now() - 30 * 60 * 1000),
      read: false
    }
  ]);

  const [selectedRequest, setSelectedRequest] = useState<RepairRequest | null>(null);
  const [showIERForm, setShowIERForm] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [formData, setFormData] = useState<IERData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleViewRequest = (requestId: string) => {
    // Navigate to request details page
    console.log('Viewing request:', requestId);
  };

  const handleCreateIER = (requestId: string) => {
    const request = requests.find(r => r.id === requestId);
    if (request) {
      setSelectedRequest(request);
      setShowIERForm(true);
      setShowPreview(false);
      setFormData(null);
    }
  };

  const handleIERFormSubmit = async (data: IERData) => {
    const validation = await validateIERData(data);
    if (!validation.isValid) {
      Object.values(validation.errors || {}).forEach(error => {
        if (typeof error === 'string') {
          toast.error(error);
        }
      });
      return;
    }

    setFormData(data);
    setShowPreview(true);
  };

  const handlePreviewSubmit = async () => {
    if (!formData) return;

    setIsSubmitting(true);
    try {
      await ierService.submitIER(formData);
      
      // Update request status
      setRequests(requests.map(request =>
        request.id === formData.requestId
          ? { ...request, status: 'in_progress' }
          : request
      ));

      // Add notification
      setNotifications(prev => [{
        id: Date.now(),
        type: 'new_request',
        message: `IER created for ${selectedRequest?.hospitalName}`,
        time: new Date(),
        read: false
      }, ...prev]);

      toast.success('IER submitted successfully');
      setShowIERForm(false);
      setShowPreview(false);
      setSelectedRequest(null);
      setFormData(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to submit IER');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePreviewEdit = () => {
    setShowPreview(false);
  };

  const handleIERCancel = () => {
    setShowIERForm(false);
    setShowPreview(false);
    setSelectedRequest(null);
    setFormData(null);
  };

  const markNotificationAsRead = (notificationId: number) => {
    setNotifications(notifications.map(notification =>
      notification.id === notificationId
        ? { ...notification, read: true }
        : notification
    ));
  };

  const getUrgencyBadgeClass = (urgency: RepairRequest['urgencyLevel']) => {
    const classes = {
      normal: 'badge-blue',
      urgent: 'badge-orange',
      critical: 'badge-red'
    };
    return classes[urgency];
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (showIERForm && selectedRequest) {
    if (showPreview && formData) {
      return (
        <IERPreview
          data={formData}
          onEdit={handlePreviewEdit}
          onSubmit={handlePreviewSubmit}
          onCancel={handleIERCancel}
          isSubmitting={isSubmitting}
        />
      );
    }

    return (
      <IERForm
        requestId={selectedRequest.id}
        equipmentType={selectedRequest.equipmentType}
        modelNumber={selectedRequest.modelNumber}
        serialNumber={selectedRequest.serialNumber}
        problemDescription={selectedRequest.problemDescription}
        onSubmit={handleIERFormSubmit}
        onCancel={handleIERCancel}
        isSubmitting={isSubmitting}
      />
    );
  }

  return (
    <div className="admin-dashboard">
      <div className="dashboard-header">
        <h1>Dashboard</h1>
        <div className="notifications-wrapper">
          <button className="notifications-button">
            Notifications
            {notifications.filter(n => !n.read).length > 0 && (
              <span className="notification-badge">
                {notifications.filter(n => !n.read).length}
              </span>
            )}
          </button>
          <div className="notifications-panel">
            {notifications.map(notification => (
              <div 
                key={notification.id} 
                className={`notification-item ${notification.read ? 'read' : ''}`}
                onClick={() => markNotificationAsRead(notification.id)}
              >
                <div className="notification-content">
                  <span className={`notification-type ${notification.type}`}></span>
                  <p>{notification.message}</p>
                  <small>{formatDate(notification.time)}</small>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="dashboard-stats">
        <div className="stat-card">
          <h3>Pending Requests</h3>
          <div className="stat-value">{requests.filter(r => r.status === 'pending').length}</div>
        </div>
        <div className="stat-card">
          <h3>Critical Cases</h3>
          <div className="stat-value">{requests.filter(r => r.urgencyLevel === 'critical').length}</div>
        </div>
        <div className="stat-card">
          <h3>Today's Requests</h3>
          <div className="stat-value">
            {requests.filter(r => 
              new Date(r.submissionDate).toDateString() === new Date().toDateString()
            ).length}
          </div>
        </div>
      </div>

      <div className="requests-section">
        <h2>Pending Repair Requests</h2>
        <div className="requests-list">
          {requests.map(request => (
            <div key={request.id} className="request-card">
              <div className="request-header">
                <span className="request-id">{request.id}</span>
                <span className={`urgency-badge ${getUrgencyBadgeClass(request.urgencyLevel)}`}>
                  {request.urgencyLevel.toUpperCase()}
                </span>
              </div>

              <div className="request-body">
                <div className="request-info">
                  <h3>{request.hospitalName}</h3>
                  <p className="department">{request.departmentName}</p>
                  <p className="equipment">
                    <strong>Equipment:</strong> {request.equipmentType}<br />
                    <strong>Model:</strong> {request.modelNumber}<br />
                    <strong>Serial:</strong> {request.serialNumber}
                  </p>
                  <p className="description">{request.problemDescription}</p>
                </div>

                <div className="request-contact">
                  <p><strong>Contact:</strong> {request.contactPerson}</p>
                  <p><strong>Phone:</strong> {request.contactNumber}</p>
                  <p><strong>Submitted:</strong> {formatDate(request.submissionDate)}</p>
                </div>
              </div>

              <div className="request-actions">
                <button 
                  className="btn-secondary"
                  onClick={() => handleViewRequest(request.id)}
                >
                  View Details
                </button>
                <button 
                  className="btn-primary"
                  onClick={() => handleCreateIER(request.id)}
                >
                  Create IER
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard; 