import React from 'react';
import { IERData } from '../../types/ier';
import './IERPreview.css';

interface IERPreviewProps {
  data: IERData;
  onEdit: () => void;
  onSubmit: () => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

const IERPreview: React.FC<IERPreviewProps> = ({
  data,
  onEdit,
  onSubmit,
  onCancel,
  isSubmitting
}) => {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-MY', {
      style: 'currency',
      currency: 'MYR',
      currencyDisplay: 'narrowSymbol'
    }).format(amount);
  };

  const getStatusColor = (priority: string) => {
    const colors = {
      low: 'bg-blue-100 text-blue-800',
      medium: 'bg-yellow-100 text-yellow-800',
      high: 'bg-orange-100 text-orange-800',
      critical: 'bg-red-100 text-red-800'
    };
    return colors[priority as keyof typeof colors] || colors.low;
  };

  return (
    <div className="ier-preview">
      <div className="preview-header">
        <h2>Initial Evaluation Report - Preview</h2>
        <div className="preview-meta">
          <p><strong>Request ID:</strong> {data.requestId}</p>
          <p><strong>Date:</strong> {data.inspectionDate}</p>
          <p><strong>Technician:</strong> {data.technician}</p>
        </div>
      </div>

      <div className="preview-section">
        <h3>Visual Inspection</h3>
        <div className="preview-grid">
          <div className="preview-item">
            <label>External Condition</label>
            <p>{data.visualInspection.externalCondition}</p>
          </div>
          {data.visualInspection.missingParts && (
            <div className="preview-item">
              <label>Missing Parts</label>
              <p>{data.visualInspection.missingParts}</p>
            </div>
          )}
          <div className="preview-item">
            <label>Visible Damage</label>
            <p>{data.visualInspection.visibleDamage}</p>
          </div>
          <div className="preview-item">
            <label>Cleanliness Level</label>
            <p className="capitalize">{data.visualInspection.cleanlinessLevel}</p>
          </div>
          {data.visualInspection.notes && (
            <div className="preview-item full-width">
              <label>Additional Notes</label>
              <p>{data.visualInspection.notes}</p>
            </div>
          )}
        </div>
      </div>

      <div className="preview-section">
        <h3>Functional Testing</h3>
        <div className="test-results">
          <div className="test-grid">
            <div className="test-item">
              <span className={data.functionalTesting.powerTest ? 'passed' : 'failed'}>
                Power Test
              </span>
            </div>
            <div className="test-item">
              <span className={data.functionalTesting.displayTest ? 'passed' : 'failed'}>
                Display Test
              </span>
            </div>
            <div className="test-item">
              <span className={data.functionalTesting.controlsTest ? 'passed' : 'failed'}>
                Controls Test
              </span>
            </div>
            <div className="test-item">
              <span className={data.functionalTesting.calibrationTest ? 'passed' : 'failed'}>
                Calibration Test
              </span>
            </div>
            <div className="test-item">
              <span className={data.functionalTesting.safetyTest ? 'passed' : 'failed'}>
                Safety Test
              </span>
            </div>
          </div>
          <div className="test-notes">
            <label>Test Notes</label>
            <p>{data.functionalTesting.testNotes}</p>
          </div>
        </div>
      </div>

      <div className="preview-section">
        <h3>Diagnosis & Repair Plan</h3>
        <div className="preview-content">
          <div className="preview-item full-width">
            <label>Diagnosis Details</label>
            <p>{data.diagnosisDetails}</p>
          </div>

          {data.requiredParts.length > 0 && (
            <div className="parts-table">
              <h4>Required Parts</h4>
              <table>
                <thead>
                  <tr>
                    <th>Part Name</th>
                    <th>Part Number</th>
                    <th>Quantity</th>
                    <th>Est. Cost</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.requiredParts.map(part => (
                    <tr key={part.id}>
                      <td>{part.partName}</td>
                      <td>{part.partNumber}</td>
                      <td>{part.quantity}</td>
                      <td>{formatCurrency(part.estimatedCost)}</td>
                      <td>{formatCurrency(part.quantity * part.estimatedCost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="repair-details">
            <div className="preview-grid">
              <div className="preview-item">
                <label>Estimated Repair Time</label>
                <p>{data.estimatedRepairTime.duration} {data.estimatedRepairTime.unit}</p>
              </div>
              <div className="preview-item">
                <label>Recommended Action</label>
                <p className="capitalize">{data.recommendedAction.replace('_', ' ')}</p>
              </div>
              <div className="preview-item">
                <label>Repair Priority</label>
                <span className={`priority-badge ${getStatusColor(data.repairPriority)}`}>
                  {data.repairPriority.toUpperCase()}
                </span>
              </div>
            </div>
          </div>

          {data.additionalNotes && (
            <div className="preview-item full-width">
              <label>Additional Notes</label>
              <p>{data.additionalNotes}</p>
            </div>
          )}
        </div>
      </div>

      <div className="cost-summary">
        <h3>Cost Summary</h3>
        <div className="cost-details">
          <div className="cost-item">
            <label>Parts Total</label>
            <p>{formatCurrency(data.requiredParts.reduce((total, part) => 
              total + (part.estimatedCost * part.quantity), 0
            ))}</p>
          </div>
          <div className="cost-item">
            <label>Labor Cost</label>
            <p>{formatCurrency(data.estimatedRepairTime.duration * 
              (data.estimatedRepairTime.unit === 'hours' ? 75 : 75 * 8)
            )}</p>
          </div>
          <div className="cost-item total">
            <label>Estimated Total</label>
            <p>{formatCurrency(data.estimatedTotalCost)}</p>
          </div>
        </div>
      </div>

      <div className="preview-actions">
        <button 
          type="button" 
          className="cancel-button" 
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </button>
        <button 
          type="button" 
          className="edit-button" 
          onClick={onEdit}
          disabled={isSubmitting}
        >
          Edit Report
        </button>
        <button 
          type="button" 
          className="submit-button" 
          onClick={onSubmit}
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Submitting...' : 'Submit Report'}
        </button>
      </div>
    </div>
  );
};

export default IERPreview;