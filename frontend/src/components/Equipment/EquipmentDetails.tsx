import React, { useState, useEffect } from 'react';
import {
  getEquipmentById,
  getEquipmentMaintenanceHistory,
  uploadEquipmentDocument,
  deleteEquipmentDocument,
  Equipment
} from '../../services/equipmentService';

interface EquipmentDetailsProps {
  equipmentId: string;
  onClose: () => void;
  onEdit: (equipment: Equipment) => void;
}

interface MaintenanceRecord {
  _id: string;
  date: string;
  type: 'scheduled' | 'emergency' | 'repair';
  description: string;
  technician: string;
  outcome: 'successful' | 'unsuccessful';
  notes?: string;
  cost?: number;
  nextMaintenanceDate?: string;
}

const EquipmentDetails: React.FC<EquipmentDetailsProps> = ({
  equipmentId,
  onClose,
  onEdit
}) => {
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [maintenanceHistory, setMaintenanceHistory] = useState<MaintenanceRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'maintenance' | 'documents'>('overview');
  const [uploadingDocument, setUploadingDocument] = useState<boolean>(false);

  useEffect(() => {
    fetchEquipmentDetails();
    fetchMaintenanceHistory();
  }, [equipmentId]);

  const fetchEquipmentDetails = async () => {
    try {
      setLoading(true);
      const response = await getEquipmentById(equipmentId);
      setEquipment(response.data);
      setError(null);
    } catch (err) {
      console.error('Error fetching equipment details:', err);
      setError('Failed to load equipment details');
      // Use mock data as fallback
      setEquipment(getMockEquipment());
    } finally {
      setLoading(false);
    }
  };

  const fetchMaintenanceHistory = async () => {
    try {
      const response = await getEquipmentMaintenanceHistory(equipmentId);
      const history = (response as { data: MaintenanceRecord[] }).data || [];
      setMaintenanceHistory(history);
    } catch (err) {
      console.error('Error fetching maintenance history:', err);
      // Use mock data as fallback
      setMaintenanceHistory(getMockMaintenanceHistory());
    }
  };

  const handleDocumentUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !equipment) return;

    try {
      setUploadingDocument(true);
      const documentType = prompt('Enter document type (manual, warranty, certificate, other):') || 'other';
      const documentName = prompt('Enter document name:') || file.name;
      
      await uploadEquipmentDocument(equipment._id, file, documentType, documentName);
      fetchEquipmentDetails(); // Refresh to get updated documents
      alert('Document uploaded successfully!');
    } catch (err) {
      console.error('Error uploading document:', err);
      alert('Failed to upload document');
    } finally {
      setUploadingDocument(false);
      event.target.value = ''; // Reset file input
    }
  };

  const handleDocumentDelete = async (documentId: string) => {
    if (!equipment || !window.confirm('Are you sure you want to delete this document?')) {
      return;
    }

    try {
      await deleteEquipmentDocument(equipment._id, documentId);
      fetchEquipmentDetails(); // Refresh to get updated documents
      alert('Document deleted successfully!');
    } catch (err) {
      console.error('Error deleting document:', err);
      alert('Failed to delete document');
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getStatusColor = (status: Equipment['status']) => {
    switch (status) {
      case 'operational': return '#10b981';
      case 'under_maintenance': return '#f59e0b';
      case 'needs_repair': return '#ef4444';
      case 'out_of_service': return '#6b7280';
      default: return '#6b7280';
    }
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

  const getMaintenanceTypeIcon = (type: MaintenanceRecord['type']) => {
    switch (type) {
      case 'scheduled': return 'fas fa-calendar-check';
      case 'emergency': return 'fas fa-exclamation-triangle';
      case 'repair': return 'fas fa-tools';
      default: return 'fas fa-wrench';
    }
  };

  const getMaintenanceTypeColor = (type: MaintenanceRecord['type']) => {
    switch (type) {
      case 'scheduled': return '#10b981';
      case 'emergency': return '#ef4444';
      case 'repair': return '#f59e0b';
      default: return '#6b7280';
    }
  };

  const getMockEquipment = (): Equipment => ({
    _id: equipmentId,
    name: 'Olympus CV-190 Video Processor',
    serialNumber: 'ENDO-001',
    model: 'CV-190',
    manufacturer: 'Olympus',
    department: 'Endoscopy',
    purchaseDate: '2020-01-15',
    nextMaintenanceDate: '2024-02-15',
    lastMaintenanceDate: '2023-08-15',
    status: 'operational',
    location: 'Endoscopy Suite A',
    specifications: {
      'Processor Compatibility': 'GIF-H190, CF-HQ190L',
      'Video Output': 'HDMI, DVI',
      'Light Source': 'LED',
      'Weight': '14 kg'
    },
    documents: [
      {
        type: 'manual',
        url: '/documents/endoscopy-processor-manual.pdf',
        name: 'User Manual',
        uploadDate: '2020-01-15'
      },
      {
        type: 'warranty',
        url: '/documents/endoscopy-processor-warranty.pdf',
        name: 'Warranty Certificate',
        uploadDate: '2020-01-15'
      }
    ],
    createdAt: '2020-01-15T00:00:00Z',
    updatedAt: '2024-01-15T00:00:00Z'
  });

  const getMockMaintenanceHistory = (): MaintenanceRecord[] => [
    {
      _id: '1',
      date: '2023-08-15',
      type: 'scheduled',
      description: 'Quarterly maintenance check',
      technician: 'John Smith',
      outcome: 'successful',
      notes: 'All systems functioning normally. Replaced cooling filters.',
      cost: 1200,
      nextMaintenanceDate: '2024-02-15'
    },
    {
      _id: '2',
      date: '2023-05-10',
      type: 'repair',
      description: 'Gradient coil replacement',
      technician: 'Sarah Johnson',
      outcome: 'successful',
      notes: 'Replaced faulty gradient coil. System tested and operational.',
      cost: 8500
    },
    {
      _id: '3',
      date: '2023-02-15',
      type: 'scheduled',
      description: 'Semi-annual maintenance',
      technician: 'Mike Wilson',
      outcome: 'successful',
      notes: 'Routine maintenance completed. Minor calibration adjustments made.',
      cost: 1500
    }
  ];

  if (loading) {
    return (
      <div className="modal-overlay">
        <div className="modal-content equipment-details-modal">
          <div className="loading-container">
            <div className="spinner"></div>
            <p>Loading equipment details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!equipment) {
    return (
      <div className="modal-overlay">
        <div className="modal-content equipment-details-modal">
          <div className="error-container">
            <i className="fas fa-exclamation-triangle"></i>
            <h3>Equipment Not Found</h3>
            <p>The requested equipment could not be found.</p>
            <button className="btn btn-primary" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay">
      <div className="modal-content equipment-details-modal">
        {/* Header */}
        <div className="modal-header">
          <div className="equipment-header-info">
            <h2>
              <i className="fas fa-medical-kit"></i>
              {equipment.name}
            </h2>
            <div 
              className="status-badge"
              style={{ backgroundColor: getStatusColor(equipment.status) }}
            >
              <i className={getStatusIcon(equipment.status)}></i>
              {equipment.status.replace('_', ' ').toUpperCase()}
            </div>
          </div>
          <div className="header-actions">
            <button
              className="btn btn-secondary"
              onClick={() => onEdit(equipment)}
            >
              <i className="fas fa-edit"></i>
              Edit
            </button>
            <button className="close-btn" onClick={onClose}>
              <i className="fas fa-times"></i>
            </button>
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="error-banner">
            <i className="fas fa-exclamation-triangle"></i>
            {error}
          </div>
        )}

        {/* Tabs */}
        <div className="tabs-container">
          <div className="tabs">
            <button
              className={`tab ${activeTab === 'overview' ? 'active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              <i className="fas fa-info-circle"></i>
              Overview
            </button>
            <button
              className={`tab ${activeTab === 'maintenance' ? 'active' : ''}`}
              onClick={() => setActiveTab('maintenance')}
            >
              <i className="fas fa-tools"></i>
              Maintenance History
            </button>
            <button
              className={`tab ${activeTab === 'documents' ? 'active' : ''}`}
              onClick={() => setActiveTab('documents')}
            >
              <i className="fas fa-file-alt"></i>
              Documents
            </button>
          </div>
        </div>

        {/* Tab Content */}
        <div className="tab-content">
          {activeTab === 'overview' && (
            <div className="overview-tab">
              <div className="details-grid">
                <div className="details-section">
                  <h3>Basic Information</h3>
                  <div className="detail-item">
                    <span className="detail-label">Serial Number:</span>
                    <span className="detail-value">{equipment.serialNumber}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Model:</span>
                    <span className="detail-value">{equipment.model}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Manufacturer:</span>
                    <span className="detail-value">{equipment.manufacturer}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Department:</span>
                    <span className="detail-value">{equipment.department}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Location:</span>
                    <span className="detail-value">
                      <i className="fas fa-map-marker-alt"></i>
                      {equipment.location}
                    </span>
                  </div>
                </div>

                <div className="details-section">
                  <h3>Important Dates</h3>
                  <div className="detail-item">
                    <span className="detail-label">Purchase Date:</span>
                    <span className="detail-value">{formatDate(equipment.purchaseDate)}</span>
                  </div>
                  {equipment.lastMaintenanceDate && (
                    <div className="detail-item">
                      <span className="detail-label">Last Maintenance:</span>
                      <span className="detail-value">{formatDate(equipment.lastMaintenanceDate)}</span>
                    </div>
                  )}
                  <div className="detail-item">
                    <span className="detail-label">Next Maintenance:</span>
                    <span className="detail-value">{formatDate(equipment.nextMaintenanceDate)}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Created:</span>
                    <span className="detail-value">{formatDate(equipment.createdAt)}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Last Updated:</span>
                    <span className="detail-value">{formatDate(equipment.updatedAt)}</span>
                  </div>
                </div>

                {equipment.specifications && Object.keys(equipment.specifications).length > 0 && (
                  <div className="details-section full-width">
                    <h3>Specifications</h3>
                    <div className="specifications-grid">
                      {Object.entries(equipment.specifications).map(([key, value]) => (
                        <div key={key} className="detail-item">
                          <span className="detail-label">{key}:</span>
                          <span className="detail-value">{value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'maintenance' && (
            <div className="maintenance-tab">
              <div className="maintenance-header">
                <h3>Maintenance History</h3>
                <p>Complete maintenance and repair history for this equipment</p>
              </div>
              
              {maintenanceHistory.length === 0 ? (
                <div className="empty-state">
                  <i className="fas fa-tools"></i>
                  <h4>No Maintenance Records</h4>
                  <p>No maintenance history available for this equipment.</p>
                </div>
              ) : (
                <div className="maintenance-timeline">
                  {maintenanceHistory.map((record) => (
                    <div key={record._id} className="maintenance-record">
                      <div className="record-header">
                        <div className="record-type">
                          <i 
                            className={getMaintenanceTypeIcon(record.type)}
                            style={{ color: getMaintenanceTypeColor(record.type) }}
                          ></i>
                          <span className="type-label">
                            {record.type.charAt(0).toUpperCase() + record.type.slice(1)}
                          </span>
                        </div>
                        <div className="record-date">{formatDate(record.date)}</div>
                      </div>
                      
                      <div className="record-content">
                        <h4>{record.description}</h4>
                        <div className="record-details">
                          <div className="detail-row">
                            <span className="label">Technician:</span>
                            <span className="value">{record.technician}</span>
                          </div>
                          <div className="detail-row">
                            <span className="label">Outcome:</span>
                            <span className={`value outcome ${record.outcome}`}>
                              <i className={`fas ${record.outcome === 'successful' ? 'fa-check' : 'fa-times'}`}></i>
                              {record.outcome.charAt(0).toUpperCase() + record.outcome.slice(1)}
                            </span>
                          </div>
                          {record.cost && (
                            <div className="detail-row">
                              <span className="label">Cost:</span>
                              <span className="value">${record.cost.toLocaleString()}</span>
                            </div>
                          )}
                          {record.nextMaintenanceDate && (
                            <div className="detail-row">
                              <span className="label">Next Maintenance:</span>
                              <span className="value">{formatDate(record.nextMaintenanceDate)}</span>
                            </div>
                          )}
                        </div>
                        {record.notes && (
                          <div className="record-notes">
                            <strong>Notes:</strong> {record.notes}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'documents' && (
            <div className="documents-tab">
              <div className="documents-header">
                <h3>Documents</h3>
                <div className="upload-section">
                  <input
                    type="file"
                    id="document-upload"
                    onChange={handleDocumentUpload}
                    style={{ display: 'none' }}
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                  />
                  <button
                    className="btn btn-primary"
                    onClick={() => document.getElementById('document-upload')?.click()}
                    disabled={uploadingDocument}
                  >
                    {uploadingDocument ? (
                      <>
                        <i className="fas fa-spinner fa-spin"></i>
                        Uploading...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-upload"></i>
                        Upload Document
                      </>
                    )}
                  </button>
                </div>
              </div>

              {equipment.documents && equipment.documents.length > 0 ? (
                <div className="documents-grid">
                  {equipment.documents.map((doc, index) => (
                    <div key={index} className="document-card">
                      <div className="document-icon">
                        <i className={`fas ${
                          doc.type === 'manual' ? 'fa-book' :
                          doc.type === 'warranty' ? 'fa-shield-alt' :
                          doc.type === 'certificate' ? 'fa-certificate' :
                          'fa-file-alt'
                        }`}></i>
                      </div>
                      <div className="document-info">
                        <h4>{doc.name}</h4>
                        <p className="document-type">{doc.type.charAt(0).toUpperCase() + doc.type.slice(1)}</p>
                        <p className="document-date">Uploaded: {formatDate(doc.uploadDate)}</p>
                      </div>
                      <div className="document-actions">
                        <button
                          className="action-btn view-btn"
                          onClick={() => window.open(doc.url, '_blank')}
                          title="View Document"
                        >
                          <i className="fas fa-eye"></i>
                        </button>
                        <button
                          className="action-btn download-btn"
                          onClick={() => {
                            const link = document.createElement('a');
                            link.href = doc.url;
                            link.download = doc.name;
                            link.click();
                          }}
                          title="Download Document"
                        >
                          <i className="fas fa-download"></i>
                        </button>
                        <button
                          className="action-btn delete-btn"
                          onClick={() => handleDocumentDelete(`doc-${index}`)}
                          title="Delete Document"
                        >
                          <i className="fas fa-trash"></i>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <i className="fas fa-file-alt"></i>
                  <h4>No Documents</h4>
                  <p>No documents have been uploaded for this equipment.</p>
                  <button
                    className="btn btn-primary"
                    onClick={() => document.getElementById('document-upload')?.click()}
                  >
                    <i className="fas fa-upload"></i>
                    Upload First Document
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EquipmentDetails;