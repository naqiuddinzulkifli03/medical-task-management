import React, { useState } from 'react';
import './IERForm.css';

interface IERFormData {
  requestId: string;
  inspectionDate: string;
  technician: string;
  visualInspection: {
    externalCondition: string;
    missingParts: string;
    visibleDamage: string;
    cleanlinessLevel: 'clean' | 'moderate' | 'dirty';
    notes: string;
  };
  functionalTesting: {
    powerTest: boolean;
    displayTest: boolean;
    controlsTest: boolean;
    calibrationTest: boolean;
    safetyTest: boolean;
    testNotes: string;
  };
  diagnosisDetails: string;
  requiredParts: Array<{
    id: string;
    partName: string;
    partNumber: string;
    quantity: number;
    estimatedCost: number;
  }>;
  estimatedRepairTime: {
    duration: number;
    unit: 'hours' | 'days';
  };
  recommendedAction: 'repair' | 'replace' | 'further_inspection';
  repairPriority: 'low' | 'medium' | 'high' | 'critical';
  estimatedTotalCost: number;
  additionalNotes: string;
}

interface IERFormProps {
  requestId: string;
  equipmentType: string;
  modelNumber: string;
  serialNumber: string;
  problemDescription: string;
  onSubmit: (data: IERFormData) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
  defaultTechnician?: string;
}

const IERForm: React.FC<IERFormProps> = ({
  requestId,
  equipmentType,
  modelNumber,
  serialNumber,
  problemDescription,
  onSubmit,
  onCancel,
  isSubmitting,
  defaultTechnician
}) => {
  const [formData, setFormData] = useState<IERFormData>({
    requestId,
    inspectionDate: new Date().toISOString().split('T')[0],
    technician: defaultTechnician || '',
    visualInspection: {
      externalCondition: '',
      missingParts: '',
      visibleDamage: '',
      cleanlinessLevel: 'moderate',
      notes: ''
    },
    functionalTesting: {
      powerTest: false,
      displayTest: false,
      controlsTest: false,
      calibrationTest: false,
      safetyTest: false,
      testNotes: ''
    },
    diagnosisDetails: '',
    requiredParts: [],
    estimatedRepairTime: {
      duration: 1,
      unit: 'hours'
    },
    recommendedAction: 'repair',
    repairPriority: 'medium',
    estimatedTotalCost: 0,
    additionalNotes: ''
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleVisualInspectionChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      visualInspection: {
        ...prev.visualInspection,
        [name]: value
      }
    }));
  };

  const handleFunctionalTestingChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      functionalTesting: {
        ...prev.functionalTesting,
        [name]: checked
      }
    }));
  };

  const handleAddPart = () => {
    setFormData(prev => ({
      ...prev,
      requiredParts: [
        ...prev.requiredParts,
        {
          id: Date.now().toString(),
          partName: '',
          partNumber: '',
          quantity: 1,
          estimatedCost: 0
        }
      ]
    }));
  };

  const handlePartChange = (id: string, field: keyof IERFormData['requiredParts'][0], value: string | number) => {
    setFormData(prev => ({
      ...prev,
      requiredParts: prev.requiredParts.map(part =>
        part.id === id ? { ...part, [field]: value } : part
      )
    }));
  };

  const handleRemovePart = (id: string) => {
    setFormData(prev => ({
      ...prev,
      requiredParts: prev.requiredParts.filter(part => part.id !== id)
    }));
  };

  const calculateTotalCost = () => {
    const partsCost = formData.requiredParts.reduce((total, part) => 
      total + (part.estimatedCost * part.quantity), 0
    );
    const laborCost = formData.estimatedRepairTime.duration * 
      (formData.estimatedRepairTime.unit === 'hours' ? 75 : 75 * 8); // $75/hour
    return partsCost + laborCost;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const totalCost = calculateTotalCost();
    onSubmit({
      ...formData,
      estimatedTotalCost: totalCost
    });
  };

  return (
    <div className="ier-form">
      <div className="ier-form-header">
        <h2>Initial Evaluation Report (IER)</h2>
        <div className="equipment-info">
          <p><strong>Equipment:</strong> {equipmentType}</p>
          <p><strong>Model:</strong> {modelNumber}</p>
          <p><strong>Serial:</strong> {serialNumber}</p>
        </div>
        <div className="problem-description">
          <h3>Reported Problem:</h3>
          <p>{problemDescription}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="form-section">
          <h3>Basic Information</h3>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="inspectionDate">Inspection Date *</label>
              <input
                type="date"
                id="inspectionDate"
                name="inspectionDate"
                value={formData.inspectionDate}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="technician">Technician Name *</label>
              <input
                type="text"
                id="technician"
                name="technician"
                value={formData.technician}
                onChange={handleInputChange}
                required
              />
            </div>
          </div>
        </div>

        <div className="form-section">
          <h3>Visual Inspection</h3>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="externalCondition">External Condition *</label>
              <textarea
                id="externalCondition"
                name="externalCondition"
                value={formData.visualInspection.externalCondition}
                onChange={handleVisualInspectionChange}
                required
                rows={3}
              />
            </div>

            <div className="form-group">
              <label htmlFor="missingParts">Missing Parts</label>
              <textarea
                id="missingParts"
                name="missingParts"
                value={formData.visualInspection.missingParts}
                onChange={handleVisualInspectionChange}
                rows={3}
              />
            </div>

            <div className="form-group">
              <label htmlFor="visibleDamage">Visible Damage *</label>
              <textarea
                id="visibleDamage"
                name="visibleDamage"
                value={formData.visualInspection.visibleDamage}
                onChange={handleVisualInspectionChange}
                required
                rows={3}
              />
            </div>

            <div className="form-group">
              <label htmlFor="cleanlinessLevel">Cleanliness Level *</label>
              <select
                id="cleanlinessLevel"
                name="cleanlinessLevel"
                value={formData.visualInspection.cleanlinessLevel}
                onChange={handleVisualInspectionChange}
                required
              >
                <option value="clean">Clean</option>
                <option value="moderate">Moderate</option>
                <option value="dirty">Dirty</option>
              </select>
            </div>

            <div className="form-group full-width">
              <label htmlFor="notes">Additional Notes</label>
              <textarea
                id="notes"
                name="notes"
                value={formData.visualInspection.notes}
                onChange={handleVisualInspectionChange}
                rows={3}
              />
            </div>
          </div>
        </div>

        <div className="form-section">
          <h3>Functional Testing</h3>
          <div className="checkbox-grid">
            <label className="checkbox-label">
              <input
                type="checkbox"
                name="powerTest"
                checked={formData.functionalTesting.powerTest}
                onChange={handleFunctionalTestingChange}
              />
              Power Test
            </label>

            <label className="checkbox-label">
              <input
                type="checkbox"
                name="displayTest"
                checked={formData.functionalTesting.displayTest}
                onChange={handleFunctionalTestingChange}
              />
              Display Test
            </label>

            <label className="checkbox-label">
              <input
                type="checkbox"
                name="controlsTest"
                checked={formData.functionalTesting.controlsTest}
                onChange={handleFunctionalTestingChange}
              />
              Controls Test
            </label>

            <label className="checkbox-label">
              <input
                type="checkbox"
                name="calibrationTest"
                checked={formData.functionalTesting.calibrationTest}
                onChange={handleFunctionalTestingChange}
              />
              Calibration Test
            </label>

            <label className="checkbox-label">
              <input
                type="checkbox"
                name="safetyTest"
                checked={formData.functionalTesting.safetyTest}
                onChange={handleFunctionalTestingChange}
              />
              Safety Test
            </label>
          </div>

          <div className="form-group full-width">
            <label htmlFor="testNotes">Test Notes *</label>
            <textarea
              id="testNotes"
              name="testNotes"
              value={formData.functionalTesting.testNotes}
              onChange={(e) => setFormData(prev => ({
                ...prev,
                functionalTesting: {
                  ...prev.functionalTesting,
                  testNotes: e.target.value
                }
              }))}
              required
              rows={3}
            />
          </div>
        </div>

        <div className="form-section">
          <h3>Diagnosis & Repair Plan</h3>
          <div className="form-group full-width">
            <label htmlFor="diagnosisDetails">Diagnosis Details *</label>
            <textarea
              id="diagnosisDetails"
              name="diagnosisDetails"
              value={formData.diagnosisDetails}
              onChange={handleInputChange}
              required
              rows={4}
            />
          </div>

          <h4>Required Parts</h4>
          <div className="parts-list">
            {formData.requiredParts.map(part => (
              <div key={part.id} className="part-item">
                <div className="part-inputs">
                  <input
                    type="text"
                    placeholder="Part Name"
                    value={part.partName}
                    onChange={(e) => handlePartChange(part.id, 'partName', e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Part Number"
                    value={part.partNumber}
                    onChange={(e) => handlePartChange(part.id, 'partNumber', e.target.value)}
                  />
                  <input
                    type="number"
                    placeholder="Quantity"
                    value={part.quantity}
                    onChange={(e) => handlePartChange(part.id, 'quantity', parseInt(e.target.value))}
                    min="1"
                  />
                  <input
                    type="number"
                    placeholder="Est. Cost"
                    value={part.estimatedCost}
                    onChange={(e) => handlePartChange(part.id, 'estimatedCost', parseFloat(e.target.value))}
                    min="0"
                    step="0.01"
                  />
                </div>
                <button
                  type="button"
                  className="remove-part-btn"
                  onClick={() => handleRemovePart(part.id)}
                >
                  Remove
                </button>
              </div>
            ))}
            <button type="button" className="add-part-btn" onClick={handleAddPart}>
              Add Part
            </button>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="estimatedRepairTime">Estimated Repair Time *</label>
              <div className="time-input">
                <input
                  type="number"
                  id="duration"
                  value={formData.estimatedRepairTime.duration}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    estimatedRepairTime: {
                      ...prev.estimatedRepairTime,
                      duration: parseInt(e.target.value)
                    }
                  }))}
                  min="1"
                  required
                />
                <select
                  value={formData.estimatedRepairTime.unit}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    estimatedRepairTime: {
                      ...prev.estimatedRepairTime,
                      unit: e.target.value as 'hours' | 'days'
                    }
                  }))}
                >
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="recommendedAction">Recommended Action *</label>
              <select
                id="recommendedAction"
                name="recommendedAction"
                value={formData.recommendedAction}
                onChange={handleInputChange}
                required
              >
                <option value="repair">Repair</option>
                <option value="replace">Replace</option>
                <option value="further_inspection">Further Inspection Needed</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="repairPriority">Repair Priority *</label>
              <select
                id="repairPriority"
                name="repairPriority"
                value={formData.repairPriority}
                onChange={handleInputChange}
                required
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="form-group full-width">
            <label htmlFor="additionalNotes">Additional Notes</label>
            <textarea
              id="additionalNotes"
              name="additionalNotes"
              value={formData.additionalNotes}
              onChange={handleInputChange}
              rows={4}
            />
          </div>
        </div>

        <div className="cost-summary">
          <h3>Cost Summary</h3>
          <div className="cost-details">
            <p>
              <strong>Parts Total:</strong> RM
              {formData.requiredParts.reduce((total, part) => 
                total + (part.estimatedCost * part.quantity), 0
              ).toFixed(2)}
            </p>
            <p>
              <strong>Labor Cost:</strong> RM
              {(formData.estimatedRepairTime.duration * 
                (formData.estimatedRepairTime.unit === 'hours' ? 75 : 75 * 8)
              ).toFixed(2)}
            </p>
            <p className="total-cost">
              <strong>Estimated Total:</strong> RM{calculateTotalCost().toFixed(2)}
            </p>
          </div>
        </div>

        <div className="form-actions">
          <button 
            type="button" 
            className="cancel-button" 
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button 
            type="submit" 
            className="submit-button"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Submitting...' : 'Submit IER'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default IERForm;