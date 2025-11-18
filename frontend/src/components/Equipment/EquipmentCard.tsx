import React from 'react';
import { Equipment } from '../../services/equipmentService';

interface EquipmentCardProps {
  equipment: Equipment;
  viewMode: 'grid' | 'list';
  onEdit: (equipment: Equipment) => void;
  onDelete: (id: string) => void;
  onViewDetails: (equipmentId: string) => void;
  getStatusColor: (status: Equipment['status']) => string;
}

const EquipmentCard: React.FC<EquipmentCardProps> = ({
  equipment,
  viewMode,
  onEdit,
  onDelete,
  onViewDetails,
  getStatusColor
}) => {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const getStatusIcon = (status: Equipment['status']) => {
    switch (status) {
      case 'operational': return 'fas fa-check-circle';
      case 'under_maintenance': return 'fas fa-tools';
      case 'needs_repair': return 'fas fa-exclamation-triangle';
      case 'out_of_service': return 'fas fa-times-circle';
      default: return 'fas fa-question-circle';
    }
  };

  const getStatusText = (status: Equipment['status']) => {
    switch (status) {
      case 'operational': return 'Operational';
      case 'under_maintenance': return 'Under Maintenance';
      case 'needs_repair': return 'Needs Repair';
      case 'out_of_service': return 'Out of Service';
      default: return 'Unknown';
    }
  };

  const isMaintenanceDue = () => {
    const nextMaintenance = new Date(equipment.nextMaintenanceDate);
    const today = new Date();
    const daysUntilMaintenance = Math.ceil((nextMaintenance.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return daysUntilMaintenance <= 30;
  };

  if (viewMode === 'list') {
    return (
      <div className="equipment-list-item">
        <div className="equipment-info">
          <div className="equipment-main">
            <h3>{equipment.name}</h3>
            <p className="equipment-model">{equipment.manufacturer} - {equipment.model}</p>
          </div>
          <div className="equipment-details">
            <span className="equipment-serial">SN: {equipment.serialNumber}</span>
            <span className="equipment-department">{equipment.department}</span>
            <span className="equipment-location">
              <i className="fas fa-map-marker-alt"></i>
              {equipment.location}
            </span>
          </div>
        </div>
        
        <div className="equipment-status">
          <div 
            className="status-badge"
            style={{ backgroundColor: getStatusColor(equipment.status) }}
          >
            <i className={getStatusIcon(equipment.status)}></i>
            {getStatusText(equipment.status)}
          </div>
          {isMaintenanceDue() && (
            <div className="maintenance-warning">
              <i className="fas fa-calendar-exclamation"></i>
              Maintenance Due
            </div>
          )}
        </div>

        <div className="equipment-dates">
          <div className="date-item">
            <span className="date-label">Purchase Date:</span>
            <span className="date-value">{formatDate(equipment.purchaseDate)}</span>
          </div>
          <div className="date-item">
            <span className="date-label">Next Maintenance:</span>
            <span className="date-value">{formatDate(equipment.nextMaintenanceDate)}</span>
          </div>
        </div>

        <div className="equipment-actions">
          <button
            className="action-btn view-btn"
            onClick={() => onViewDetails(equipment._id)}
            title="View Details"
          >
            <i className="fas fa-eye"></i>
          </button>
          <button
            className="action-btn edit-btn"
            onClick={() => onEdit(equipment)}
            title="Edit Equipment"
          >
            <i className="fas fa-edit"></i>
          </button>
          <button
            className="action-btn delete-btn"
            onClick={() => onDelete(equipment._id)}
            title="Delete Equipment"
          >
            <i className="fas fa-trash"></i>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="equipment-card">
      <div className="equipment-card-header">
        <div className="equipment-title">
          <h3>{equipment.name}</h3>
          <div 
            className="status-badge"
            style={{ backgroundColor: getStatusColor(equipment.status) }}
          >
            <i className={getStatusIcon(equipment.status)}></i>
            {getStatusText(equipment.status)}
          </div>
        </div>
        {isMaintenanceDue() && (
          <div className="maintenance-alert">
            <i className="fas fa-exclamation-triangle"></i>
            Maintenance Due
          </div>
        )}
      </div>

      <div className="equipment-card-body">
        <div className="equipment-field">
          <span className="field-label">Model:</span>
          <span className="field-value">{equipment.model}</span>
        </div>
        
        <div className="equipment-field">
          <span className="field-label">Manufacturer:</span>
          <span className="field-value">{equipment.manufacturer}</span>
        </div>
        
        <div className="equipment-field">
          <span className="field-label">Serial Number:</span>
          <span className="field-value">{equipment.serialNumber}</span>
        </div>
        
        <div className="equipment-field">
          <span className="field-label">Department:</span>
          <span className="field-value">{equipment.department}</span>
        </div>
        
        <div className="equipment-field">
          <span className="field-label">Location:</span>
          <span className="field-value">
            <i className="fas fa-map-marker-alt"></i>
            {equipment.location}
          </span>
        </div>
        
        <div className="equipment-field">
          <span className="field-label">Purchase Date:</span>
          <span className="field-value">{formatDate(equipment.purchaseDate)}</span>
        </div>
        
        <div className="equipment-field">
          <span className="field-label">Next Maintenance:</span>
          <span className={`field-value ${isMaintenanceDue() ? 'maintenance-due' : ''}`}>
            {formatDate(equipment.nextMaintenanceDate)}
          </span>
        </div>

        {equipment.lastMaintenanceDate && (
          <div className="equipment-field">
            <span className="field-label">Last Maintenance:</span>
            <span className="field-value">{formatDate(equipment.lastMaintenanceDate)}</span>
          </div>
        )}

        {equipment.specifications && Object.keys(equipment.specifications).length > 0 && (
          <div className="equipment-specifications">
            <span className="field-label">Specifications:</span>
            <div className="specifications-list">
              {Object.entries(equipment.specifications).map(([key, value]) => (
                <div key={key} className="spec-item">
                  <span className="spec-key">{key}:</span>
                  <span className="spec-value">{value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="equipment-card-footer">
        <div className="equipment-actions">
          <button
            className="btn btn-primary"
            onClick={() => onViewDetails(equipment._id)}
          >
            <i className="fas fa-eye"></i>
            View Details
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => onEdit(equipment)}
          >
            <i className="fas fa-edit"></i>
            Edit
          </button>
          <button
            className="btn btn-danger"
            onClick={() => onDelete(equipment._id)}
          >
            <i className="fas fa-trash"></i>
            Delete
          </button>
        </div>
      </div>
    </div>
  );
};

export default EquipmentCard;