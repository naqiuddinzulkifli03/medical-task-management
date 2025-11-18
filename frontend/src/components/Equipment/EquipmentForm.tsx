import React, { useState, useEffect } from 'react';
import { Equipment, CreateEquipmentData, UpdateEquipmentData } from '../../services/equipmentService';

interface EquipmentFormProps {
  equipment?: Equipment | null;
  departments: string[];
  manufacturers: string[];
  onSubmit:
    | ((data: CreateEquipmentData) => void | Promise<void>)
    | ((data: UpdateEquipmentData) => void | Promise<void>);
  onClose: () => void;
  loading: boolean;
}

const EquipmentForm: React.FC<EquipmentFormProps> = ({
  equipment,
  departments,
  manufacturers,
  onSubmit,
  onClose,
  loading
}) => {
  const [formData, setFormData] = useState<CreateEquipmentData & { status?: Equipment['status'] }>({
    name: '',
    serialNumber: '',
    model: '',
    manufacturer: '',
    department: '',
    purchaseDate: '',
    nextMaintenanceDate: '',
    location: '',
    specifications: {}
  });
  
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [specifications, setSpecifications] = useState<{ key: string; value: string }[]>([]);

  useEffect(() => {
    if (equipment) {
      setFormData({
        name: equipment.name,
        serialNumber: equipment.serialNumber,
        model: equipment.model,
        manufacturer: equipment.manufacturer,
        department: equipment.department,
        purchaseDate: equipment.purchaseDate.split('T')[0],
        nextMaintenanceDate: equipment.nextMaintenanceDate.split('T')[0],
        location: equipment.location,
        status: equipment.status,
        specifications: equipment.specifications || {}
      });
      
      // Convert specifications object to array for editing
      if (equipment.specifications) {
        setSpecifications(
          Object.entries(equipment.specifications).map(([key, value]) => ({ key, value }))
        );
      }
    } else {
      // Set default next maintenance date to 1 year from now
      const nextYear = new Date();
      nextYear.setFullYear(nextYear.getFullYear() + 1);
      setFormData(prev => ({
        ...prev,
        nextMaintenanceDate: nextYear.toISOString().split('T')[0]
      }));
    }
  }, [equipment]);

  const validateForm = (): boolean => {
    const newErrors: { [key: string]: string } = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Equipment name is required';
    }

    if (!formData.serialNumber.trim()) {
      newErrors.serialNumber = 'Serial number is required';
    }

    if (!formData.model.trim()) {
      newErrors.model = 'Model is required';
    }

    if (!formData.manufacturer.trim()) {
      newErrors.manufacturer = 'Manufacturer is required';
    }

    if (!formData.department.trim()) {
      newErrors.department = 'Department is required';
    }

    if (!formData.purchaseDate) {
      newErrors.purchaseDate = 'Purchase date is required';
    }

    if (!formData.nextMaintenanceDate) {
      newErrors.nextMaintenanceDate = 'Next maintenance date is required';
    }

    if (!formData.location.trim()) {
      newErrors.location = 'Location is required';
    }

    // Validate that next maintenance date is in the future
    if (formData.nextMaintenanceDate) {
      const nextMaintenance = new Date(formData.nextMaintenanceDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (nextMaintenance < today) {
        newErrors.nextMaintenanceDate = 'Next maintenance date must be in the future';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const handleSpecificationChange = (index: number, field: 'key' | 'value', value: string) => {
    const newSpecs = [...specifications];
    newSpecs[index] = { ...newSpecs[index], [field]: value };
    setSpecifications(newSpecs);
  };

  const addSpecification = () => {
    setSpecifications([...specifications, { key: '', value: '' }]);
  };

  const removeSpecification = (index: number) => {
    setSpecifications(specifications.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    // Convert specifications array back to object
    const specsObject: { [key: string]: string } = {};
    specifications.forEach(spec => {
      if (spec.key.trim() && spec.value.trim()) {
        specsObject[spec.key.trim()] = spec.value.trim();
      }
    });

    const submitData = {
      ...formData,
      specifications: Object.keys(specsObject).length > 0 ? specsObject : undefined
    };

    onSubmit(submitData);
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content equipment-form-modal">
        <div className="modal-header">
          <h2>
            <i className="fas fa-medical-kit"></i>
            {equipment ? 'Edit Equipment' : 'Add New Equipment'}
          </h2>
          <button className="close-btn" onClick={onClose}>
            <i className="fas fa-times"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="equipment-form">
          <div className="form-grid">
            {/* Basic Information */}
            <div className="form-section">
              <h3>Basic Information</h3>
              
              <div className="form-group">
                <label htmlFor="name">Equipment Name *</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  className={errors.name ? 'error' : ''}
                  placeholder="Enter equipment name"
                />
                {errors.name && <span className="error-text">{errors.name}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="serialNumber">Serial Number *</label>
                <input
                  type="text"
                  id="serialNumber"
                  name="serialNumber"
                  value={formData.serialNumber}
                  onChange={handleInputChange}
                  className={errors.serialNumber ? 'error' : ''}
                  placeholder="Enter serial number"
                />
                {errors.serialNumber && <span className="error-text">{errors.serialNumber}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="model">Model *</label>
                <input
                  type="text"
                  id="model"
                  name="model"
                  value={formData.model}
                  onChange={handleInputChange}
                  className={errors.model ? 'error' : ''}
                  placeholder="Enter model"
                />
                {errors.model && <span className="error-text">{errors.model}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="manufacturer">Manufacturer *</label>
                <select
                  id="manufacturer"
                  name="manufacturer"
                  value={formData.manufacturer}
                  onChange={handleInputChange}
                  className={errors.manufacturer ? 'error' : ''}
                >
                  <option value="">Select manufacturer</option>
                  {manufacturers.map(manufacturer => (
                    <option key={manufacturer} value={manufacturer}>
                      {manufacturer}
                    </option>
                  ))}
                </select>
                {errors.manufacturer && <span className="error-text">{errors.manufacturer}</span>}
              </div>
            </div>

            {/* Location & Department */}
            <div className="form-section">
              <h3>Location & Department</h3>
              
              <div className="form-group">
                <label htmlFor="department">Department *</label>
                <select
                  id="department"
                  name="department"
                  value={formData.department}
                  onChange={handleInputChange}
                  className={errors.department ? 'error' : ''}
                >
                  <option value="">Select department</option>
                  {departments.map(department => (
                    <option key={department} value={department}>
                      {department}
                    </option>
                  ))}
                </select>
                {errors.department && <span className="error-text">{errors.department}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="location">Location *</label>
                <input
                  type="text"
                  id="location"
                  name="location"
                  value={formData.location}
                  onChange={handleInputChange}
                  className={errors.location ? 'error' : ''}
                  placeholder="e.g., Room 201, Building A"
                />
                {errors.location && <span className="error-text">{errors.location}</span>}
              </div>

              {equipment && (
                <div className="form-group">
                  <label htmlFor="status">Status</label>
                  <select
                    id="status"
                    name="status"
                    value={formData.status || 'operational'}
                    onChange={handleInputChange}
                  >
                    <option value="operational">Operational</option>
                    <option value="under_maintenance">Under Maintenance</option>
                    <option value="needs_repair">Needs Repair</option>
                    <option value="out_of_service">Out of Service</option>
                  </select>
                </div>
              )}
            </div>

            {/* Dates */}
            <div className="form-section">
              <h3>Important Dates</h3>
              
              <div className="form-group">
                <label htmlFor="purchaseDate">Purchase Date *</label>
                <input
                  type="date"
                  id="purchaseDate"
                  name="purchaseDate"
                  value={formData.purchaseDate}
                  onChange={handleInputChange}
                  className={errors.purchaseDate ? 'error' : ''}
                />
                {errors.purchaseDate && <span className="error-text">{errors.purchaseDate}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="nextMaintenanceDate">Next Maintenance Date *</label>
                <input
                  type="date"
                  id="nextMaintenanceDate"
                  name="nextMaintenanceDate"
                  value={formData.nextMaintenanceDate}
                  onChange={handleInputChange}
                  className={errors.nextMaintenanceDate ? 'error' : ''}
                />
                {errors.nextMaintenanceDate && <span className="error-text">{errors.nextMaintenanceDate}</span>}
              </div>
            </div>

            {/* Specifications */}
            <div className="form-section full-width">
              <h3>Specifications</h3>
              
              <div className="specifications-container">
                {specifications.map((spec, index) => (
                  <div key={index} className="specification-row">
                    <input
                      type="text"
                      placeholder="Specification name"
                      value={spec.key}
                      onChange={(e) => handleSpecificationChange(index, 'key', e.target.value)}
                    />
                    <input
                      type="text"
                      placeholder="Value"
                      value={spec.value}
                      onChange={(e) => handleSpecificationChange(index, 'value', e.target.value)}
                    />
                    <button
                      type="button"
                      className="remove-spec-btn"
                      onClick={() => removeSpecification(index)}
                    >
                      <i className="fas fa-trash"></i>
                    </button>
                  </div>
                ))}
                
                <button
                  type="button"
                  className="add-spec-btn"
                  onClick={addSpecification}
                >
                  <i className="fas fa-plus"></i>
                  Add Specification
                </button>
              </div>
            </div>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? (
                <>
                  <i className="fas fa-spinner fa-spin"></i>
                  {equipment ? 'Updating...' : 'Creating...'}
                </>
              ) : (
                <>
                  <i className="fas fa-save"></i>
                  {equipment ? 'Update Equipment' : 'Create Equipment'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EquipmentForm;