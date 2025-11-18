import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { repairService, RepairRequest, FinalReportData } from '../../services/repairService';
import { toast } from 'react-toastify';
import './FinalReportGeneration.css';

const FinalReportGeneration: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [request, setRequest] = useState<RepairRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [finalReport, setFinalReport] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (!id) return;
        
        setLoading(true);
        const data = await repairService.getRepairRequest(id);
        setRequest(data);
        
        if (data.finalReport) {
          setFinalReport(data.finalReport);
        }
        
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load repair request');
        toast.error('Failed to load repair request');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!id || !finalReport.trim()) return;
    
    try {
      setIsSubmitting(true);
      
      const reportData: FinalReportData = {
        finalReport: finalReport.trim()
      };
      
      await repairService.generateFinalReport(id, reportData);
      
      toast.success('Final report generated successfully');
      navigate('/admin/repair-requests');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate final report');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading request details...</div>;
  }

  if (error || !request) {
    return <div className="error">Error: {error || 'Request not found'}</div>;
  }

  // Only completed requests can have final reports
  if (request.status !== 'completed') {
    return (
      <div className="error">
        <h2>Cannot Generate Final Report</h2>
        <p>Final reports can only be generated for completed repair requests.</p>
        <p>Current status: {request.status.replace('_', ' ').toUpperCase()}</p>
        <button 
          className="back-button"
          onClick={() => navigate('/admin/repair-requests')}
        >
          Back to Repair Requests
        </button>
      </div>
    );
  }

  return (
    <div className="final-report-generation">
      <h1>Generate Final Report</h1>
      
      <div className="request-details">
        <h2>Request Details</h2>
        <div className="detail-grid">
          <div className="detail-item">
            <span className="label">Request ID:</span>
            <span className="value">{request.requestId}</span>
          </div>
          <div className="detail-item">
            <span className="label">Hospital:</span>
            <span className="value">{request.hospitalName}</span>
          </div>
          <div className="detail-item">
            <span className="label">Department:</span>
            <span className="value">{request.departmentName}</span>
          </div>
          <div className="detail-item">
            <span className="label">Equipment:</span>
            <span className="value">{request.equipmentType}</span>
          </div>
          <div className="detail-item">
            <span className="label">Model:</span>
            <span className="value">{request.modelNumber}</span>
          </div>
          <div className="detail-item">
            <span className="label">Serial Number:</span>
            <span className="value">{request.serialNumber}</span>
          </div>
        </div>
        
        <div className="problem-description">
          <h3>Problem Description</h3>
          <p>{request.problemDescription}</p>
        </div>
        
        {request.initialReport && (
          <div className="initial-report">
            <h3>Initial Technician Report</h3>
            <p>{request.initialReport}</p>
          </div>
        )}
      </div>
      
      <form onSubmit={handleSubmit} className="report-form">
        <h2>Final Report</h2>
        
        <div className="form-group">
          <label htmlFor="finalReport">Final Report Details</label>
          <textarea 
            id="finalReport" 
            value={finalReport} 
            onChange={(e) => setFinalReport(e.target.value)}
            placeholder="Provide a comprehensive summary of the repair work performed, parts replaced, and final status of the equipment"
            rows={8}
            required
          />
        </div>
        
        <div className="form-actions">
          <button 
            type="button" 
            className="cancel-button"
            onClick={() => navigate('/admin/repair-requests')}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button 
            type="submit" 
            className="submit-button"
            disabled={isSubmitting || !finalReport.trim()}
          >
            {isSubmitting ? 'Submitting...' : 'Generate Final Report'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default FinalReportGeneration;