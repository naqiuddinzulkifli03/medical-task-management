import React, { useState } from 'react';
import './InitialEvaluationReport.css';

interface IERFormData {
  requestId: string;
  evaluationDate: string;
  technician: string;
  findings: string;
  recommendedAction: string;
  estimatedCost: number;
  estimatedTime: string;
  partsRequired: string[];
  priority: 'low' | 'medium' | 'high';
  additionalNotes: string;
}

const InitialEvaluationReport: React.FC = () => {
  const [formData, setFormData] = useState<IERFormData>({
    requestId: 'REQ-123', // This would come from the repair request
    evaluationDate: new Date().toISOString().split('T')[0],
    technician: '',
    findings: '',
    recommendedAction: '',
    estimatedCost: 0,
    estimatedTime: '',
    partsRequired: [],
    priority: 'medium',
    additionalNotes: ''
  });

  const [newPart, setNewPart] = useState('');

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleAddPart = () => {
    if (newPart.trim()) {
      setFormData(prev => ({
        ...prev,
        partsRequired: [...prev.partsRequired, newPart.trim()]
      }));
      setNewPart('');
    }
  };

  const handleRemovePart = (index: number) => {
    setFormData(prev => ({
      ...prev,
      partsRequired: prev.partsRequired.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Here you would submit the form data to your backend
    console.log('Submitting IER:', formData);
  };

  return (
    <div className="ier-container">
      <h2>Initial Evaluation Report</h2>
      <form onSubmit={handleSubmit} className="ier-form">
        <div className="form-header">
          <div className="form-group">
            <label>Request ID</label>
            <input
              type="text"
              value={formData.requestId}
              readOnly
              className="readonly-field"
            />
          </div>
          <div className="form-group">
            <label>Evaluation Date</label>
            <input
              type="date"
              name="evaluationDate"
              value={formData.evaluationDate}
              onChange={handleInputChange}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label>Technician Name</label>
          <input
            type="text"
            name="technician"
            value={formData.technician}
            onChange={handleInputChange}
            required
          />
        </div>

        <div className="form-group">
          <label>Findings</label>
          <textarea
            name="findings"
            value={formData.findings}
            onChange={handleInputChange}
            required
            rows={4}
          />
        </div>

        <div className="form-group">
          <label>Recommended Action</label>
          <textarea
            name="recommendedAction"
            value={formData.recommendedAction}
            onChange={handleInputChange}
            required
            rows={3}
          />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Estimated Cost ($)</label>
            <input
              type="number"
              name="estimatedCost"
              value={formData.estimatedCost}
              onChange={handleInputChange}
              required
              min="0"
              step="0.01"
            />
          </div>
          <div className="form-group">
            <label>Estimated Time</label>
            <input
              type="text"
              name="estimatedTime"
              value={formData.estimatedTime}
              onChange={handleInputChange}
              placeholder="e.g., 2-3 days"
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label>Parts Required</label>
          <div className="parts-input">
            <input
              type="text"
              value={newPart}
              onChange={(e) => setNewPart(e.target.value)}
              placeholder="Enter part name"
            />
            <button type="button" onClick={handleAddPart} className="add-part-btn">
              Add Part
            </button>
          </div>
          <div className="parts-list">
            {formData.partsRequired.map((part, index) => (
              <div key={index} className="part-item">
                <span>{part}</span>
                <button
                  type="button"
                  onClick={() => handleRemovePart(index)}
                  className="remove-part-btn"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label>Priority</label>
          <select
            name="priority"
            value={formData.priority}
            onChange={handleInputChange}
            required
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>

        <div className="form-group">
          <label>Additional Notes</label>
          <textarea
            name="additionalNotes"
            value={formData.additionalNotes}
            onChange={handleInputChange}
            rows={3}
          />
        </div>

        <div className="form-actions">
          <button type="submit" className="submit-btn">Submit Report</button>
          <button type="button" className="cancel-btn">Cancel</button>
        </div>
      </form>
    </div>
  );
};

export default InitialEvaluationReport; 