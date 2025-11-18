import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { repairService, RepairRequest, TechnicianProgressData } from '../../services/repairService';
import { toast } from 'react-toastify';
import './TechnicianWorkflow.css';

// Add parser and status label mapping to align with admin views
type ParsedMeta = { position?: string; lonerRequest?: string; deliveryMethod?: string; manufacturer?: string; description: string };
function parseProblemDescription(pd: string): ParsedMeta {
  const lines = (pd || '').split(/\r?\n/);
  let position: string | undefined;
  let loner: string | undefined;
  let delivery: string | undefined;
  let manufacturer: string | undefined;
  const remaining: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    let m: RegExpMatchArray | null = null;
    if ((m = trimmed.match(/^Position:\s*(.*)$/i))) { position = m[1] || 'N/A'; continue; }
    if ((m = trimmed.match(/^Loner'?s Request:\s*(.*)$/i))) { loner = m[1] || 'N/A'; continue; }
    if ((m = trimmed.match(/^Delivery Method:\s*(.*)$/i))) { delivery = m[1] || 'N/A'; continue; }
    if ((m = trimmed.match(/^Manufacturer:\s*(.*)$/i))) { manufacturer = m[1] || 'N/A'; continue; }
    remaining.push(line);
  }
  while (remaining.length && remaining[0].trim() === '') remaining.shift();
  return { position, lonerRequest: loner, deliveryMethod: delivery, manufacturer, description: remaining.join('\n') };
}

const labelForStatus = (s: string) => {
  const map: Record<string, string> = {
    pending: 'Pending',
    approved: 'Approved',
    in_progress: 'Proceed With Repair',
    awaiting_parts: 'Quality Check (QC)',
    rejected: 'Return Without Repair',
    completed: 'FER',
    closed: 'Completed'
  };
  return map[s] || s.replace('_', ' ').toUpperCase();
};

const TechnicianWorkflow: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [request, setRequest] = useState<RepairRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<'in_progress' | 'awaiting_parts' | 'completed'>('in_progress');

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (!id) return;
        
        setLoading(true);
        const data = await repairService.getRepairRequest(id);
        setRequest(data);
        
        // Set initial form values based on existing data
        if (data.status) {
          if (['in_progress', 'awaiting_parts', 'completed'].includes(data.status)) {
            setStatus(data.status as 'in_progress' | 'awaiting_parts' | 'completed');
          }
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
    
    if (!id) return;
    
    try {
      setIsSubmitting(true);
      
      const progressData: TechnicianProgressData = {
        status
      };
      
      await repairService.updateTechnicianProgress(id, progressData);
      
      toast.success('Repair progress updated successfully');
      navigate('/technician/repair-requests', { state: { refresh: true } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update repair progress');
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

  // Parse problem description to extract manufacturer and clean content
  const meta = parseProblemDescription(request.problemDescription || '');
  const ierUrl = (request as any).ierDocumentUrl as string | undefined;
  const canViewIER = Boolean(ierUrl);

  return (
    <div className="technician-workflow">
      <h1>Repair Workflow</h1>
      
      <div className="request-details">
        <h2>Request Details</h2>
        <div className="detail-grid">
          {/* First row: Date and PIC */}
          <div className="detail-item">
            <span className="label">Date:</span>
            <span className="value">{(request.incidentDate ? new Date(request.incidentDate) : new Date(request.submissionDate)).toLocaleDateString()}</span>
          </div>
          <div className="detail-item">
            <span className="label">Person In Charge (PIC):</span>
            <span className="value">{request.contactPerson}</span>
          </div>
          {/* Removed Request ID, Equipment, Department */}
          <div className="detail-item">
            <span className="label">Site Name:</span>
            <span className="value">{request.hospitalName}</span>
          </div>
          <div className="detail-item">
            <span className="label">Manufacturer:</span>
            <span className="value">{meta.manufacturer || 'Unknown'}</span>
          </div>
          <div className="detail-item">
            <span className="label">Model:</span>
            <span className="value">{request.modelNumber}</span>
          </div>
          <div className="detail-item">
            <span className="label">Serial Number:</span>
            <span className="value">{request.serialNumber}</span>
          </div>
          <div className="detail-item">
            <span className="label">Urgency:</span>
            <span className={`value urgency-${request.urgencyLevel}`}>{request.urgencyLevel.toUpperCase()}</span>
          </div>
          <div className="detail-item">
            <span className="label">Current Status:</span>
            <span className={`value status-${request.status}`}>{labelForStatus(request.status)}</span>
          </div>
          <div className="detail-item">
            <span className="label">Submitted:</span>
            <span className="value">{new Date(request.submissionDate).toLocaleString()}</span>
          </div>
        </div>
        
        <div className="problem-description">
          <h3>Problem Description</h3>
          <p>{meta.description}</p>
        </div>
        
        {request.adminReviewNotes && (
          <div className="admin-notes">
            <h3>Administrator Notes</h3>
            <p>{request.adminReviewNotes}</p>
          </div>
        )}
      </div>
      
      <form onSubmit={handleSubmit} className="workflow-form">
        <h2>Update Repair Progress</h2>
        
        <div className="form-group">
          <label>Current Status</label>
          <div className="status-buttons">
            <button 
              type="button" 
              className={`status-button ${status === 'in_progress' ? 'active' : ''}`}
              onClick={() => setStatus('in_progress')}
            >
              In Progress
            </button>
            <button 
              type="button" 
              className={`status-button ${status === 'completed' ? 'active' : ''}`}
              onClick={() => setStatus('completed')}
            >
              Completed
            </button>
          </div>

        </div>
        
        <div className="form-group">
          <div className="ier-header">
            <label>Initial Evaluation Report</label>
            <button 
              type="button" 
              className="view-ier-button"
              disabled={!canViewIER}
              onClick={() => { if (canViewIER && ierUrl) window.open(ierUrl, '_blank'); }}
            >
              View IER
            </button>
          </div>
          {/* IER notes removed per request */}
        </div>
        

        
        <div className="form-actions">
          <button 
            type="button" 
            className="cancel-button"
            onClick={() => navigate('/technician/repair-requests')}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button 
            type="submit" 
            className="submit-button"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Submitting...' : 'Update Progress'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default TechnicianWorkflow;