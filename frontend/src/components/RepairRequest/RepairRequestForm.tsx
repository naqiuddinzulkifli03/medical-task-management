import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './RepairRequestForm.css';
import { repairService, RepairRequest } from '../../services/repairService';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';

type RepairRequestFormData = Omit<RepairRequest, 'id' | 'requestId' | 'status' | 'submissionDate' | 'read' | 'createdAt' | 'updatedAt'>;

const RepairRequestForm: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [formData, setFormData] = useState<RepairRequestFormData>({
    hospitalName: '',
    departmentName: 'Endoscopy',
    contactPerson: user?.username || 'Staff',
    contactNumber: 'N/A',
    email: user?.email || '',
    equipmentType: 'endoscopy',
    modelNumber: '',
    serialNumber: '',
    problemDescription: '',
    urgencyLevel: 'normal',
    incidentDate: ''
  });

  const [position, setPosition] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'pickup' | 'courier'>('pickup');
  const [lonerRequest, setLonerRequest] = useState<'yes' | 'no'>('no');
  const [manufacturer, setManufacturer] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const finalProblemDescription = [
        `Position: ${position || 'N/A'}`,
        `Loner's Request: ${lonerRequest === 'yes' ? 'Yes' : 'No'}`,
        `Delivery Method: ${deliveryMethod === 'pickup' ? 'Pickup' : 'Courier'}`,
        `Manufacturer: ${manufacturer || 'N/A'}`,
        '',
        formData.problemDescription
      ].join('\n');

      const payload: RepairRequestFormData = {
        ...formData,
        departmentName: 'Endoscopy',
        contactPerson: formData.contactPerson || user?.username || 'Staff',
        contactNumber: formData.contactNumber || 'N/A',
        email: formData.email || user?.email || 'staff@example.com',
        problemDescription: finalProblemDescription
      };

      const response = await repairService.createRepairRequest(payload);
      toast.success('Repair request submitted successfully! Reference number: ' + response.requestId);
      localStorage.setItem('lastSubmittedRequestId', response.requestId);
      
      setFormData({
        hospitalName: '',
        departmentName: 'Endoscopy',
        contactPerson: user?.username || 'Staff',
        contactNumber: 'N/A',
        email: user?.email || '',
        equipmentType: 'endoscopy',
        modelNumber: '',
        serialNumber: '',
        problemDescription: '',
        urgencyLevel: 'normal',
        incidentDate: ''
      });
      setPosition('');
      setDeliveryMethod('pickup');
      setLonerRequest('no');
      setManufacturer('');

      navigate(`/repair-requests/${response.requestId}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to submit repair request');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="repair-request-container">
      <div className="repair-request-card">
        <h1>Submit Repair Request</h1>
        <form onSubmit={handleSubmit}>
          <div className="form-section">
            <h2>Hospital Information</h2>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="hospitalName">
                  <i className="fas fa-hospital"></i> Hospital Name
                </label>
                <input
                  type="text"
                  id="hospitalName"
                  name="hospitalName"
                  value={formData.hospitalName}
                  onChange={handleInputChange}
                  required
                  placeholder="Enter hospital name"
                />
              </div>

              {/* Position field replaces Department */}
              <div className="form-group">
                <label htmlFor="position">
                  <i className="fas fa-id-badge"></i> Position
                </label>
                <input
                  type="text"
                  id="position"
                  name="position"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="Enter your position"
                />
              </div>
            </div>

            {/* New: Person in Charge */}
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="contactPerson">
                  <i className="fas fa-user"></i> Person in Charge
                </label>
                <input
                  type="text"
                  id="contactPerson"
                  name="contactPerson"
                  value={formData.contactPerson}
                  onChange={handleInputChange}
                  placeholder="Enter person in charge"
                />
              </div>
            </div>
          </div>

          {/* Contact Information removed per request */}

          <div className="form-section">
            <h2>Equipment Details</h2>
            <div className="equipment-type-grid">
              <div className={`equipment-type-option ${formData.equipmentType === 'endoscopy' ? 'selected' : ''}`}>
                <input
                  type="radio"
                  id="endoscopy"
                  name="equipmentType"
                  value="endoscopy"
                  checked={formData.equipmentType === 'endoscopy'}
                  onChange={handleInputChange}
                />
                <i className="fas fa-microscope equipment-icon"></i>
                <label htmlFor="endoscopy" className="equipment-label">Endoscopy</label>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="manufacturer">
                <i className="fas fa-industry"></i> Manufacturer
              </label>
              <input
                type="text"
                id="manufacturer"
                name="manufacturer"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                required
                placeholder="Enter manufacturer"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="modelNumber">
                  <i className="fas fa-barcode"></i> Model Number
                </label>
                <input
                  type="text"
                  id="modelNumber"
                  name="modelNumber"
                  value={formData.modelNumber}
                  onChange={handleInputChange}
                  required
                  placeholder="Enter model number"
                />
              </div>

              <div className="form-group">
                <label htmlFor="serialNumber">
                  <i className="fas fa-fingerprint"></i> Serial Number
                </label>
                <input
                  type="text"
                  id="serialNumber"
                  name="serialNumber"
                  value={formData.serialNumber}
                  onChange={handleInputChange}
                  required
                  placeholder="Enter serial number"
                />
              </div>
            </div>
          </div>

          <div className="form-section">
            <h2>Problem Details</h2>
            <div className="form-group">
              <label htmlFor="incidentDate">
                <i className="fas fa-calendar-day"></i> Date of Issue
              </label>
              <input
                type="date"
                id="incidentDate"
                name="incidentDate"
                value={formData.incidentDate || ''}
                onChange={handleInputChange}
              />
            </div>
            <div className="form-group">
              <label htmlFor="problemDescription">
                <i className="fas fa-exclamation-circle"></i> Problem Description
              </label>
              <textarea
                id="problemDescription"
                name="problemDescription"
                value={formData.problemDescription}
                onChange={handleInputChange}
                required
                rows={4}
                placeholder="Describe the problem in detail"
              />
            </div>

            {/* Loner's Request dropdown and message */}
            <div className="form-group">
              <label htmlFor="lonerRequest">
                <i className="fas fa-hand-holding-medical"></i> Loner's Request
              </label>
              <select
                id="lonerRequest"
                name="lonerRequest"
                value={lonerRequest}
                onChange={(e) => setLonerRequest(e.target.value as 'yes' | 'no')}
                className="pill-input"
              >
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
              {lonerRequest === 'yes' && (
                <p className="helper-text">A loner unit will be provided if available.</p>
              )}
            </div>

            {/* Delivery Method */}
            <div className="form-group">
              <label htmlFor="deliveryMethod">
                <i className="fas fa-shipping-fast"></i> Delivery Method
              </label>
              <select
                id="deliveryMethod"
                name="deliveryMethod"
                value={deliveryMethod}
                onChange={(e) => setDeliveryMethod(e.target.value as 'pickup' | 'courier')}
                className="pill-input"
              >
                <option value="pickup">Pickup</option>
                <option value="courier">Courier</option>
              </select>
            </div>

            {/* Urgency Level */}
            <div className="form-group">
              <label htmlFor="urgencyLevel">
                <i className="fas fa-thermometer-half"></i> Urgency Level
              </label>
              <select
                id="urgencyLevel"
                name="urgencyLevel"
                value={formData.urgencyLevel}
                onChange={handleInputChange}
                className="pill-input"
              >
                <option value="normal">Normal</option>
                <option value="urgent">Urgent</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="submit-button" disabled={isSubmitting}>
              {isSubmitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RepairRequestForm;