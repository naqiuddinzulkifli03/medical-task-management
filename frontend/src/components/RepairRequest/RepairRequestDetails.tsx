import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import './RepairRequestReview.css';
import { repairService, RepairRequest } from '../../services/repairService';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';

// Add parser to extract Position, Loner's Request, Delivery Method, and Manufacturer from problemDescription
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

const RepairRequestDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { hasRole } = useAuth();
  const [request, setRequest] = useState<RepairRequest | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [resubmitNotes, setResubmitNotes] = useState<string>('');
  const [resubmitting, setResubmitting] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    const fetchData = async () => {
      try {
        setLoading(true);
        if (!id) {
          setError('Missing repair request ID');
          return;
        }
        const data = await repairService.getRepairRequest(id);
        if (mounted) {
          setRequest(data);
          setError(null);
        }
      } catch (e: any) {
        setError(e?.message || 'Failed to load repair request');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchData();
    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading) {
    return <div className="loading">Loading request details...</div>;
  }

  if (error || !request) {
    return <div className="error">Error: {error || 'Request not found'}</div>;
  }

  const meta = parseProblemDescription(request.problemDescription || '');

  return (
    <div className="repair-request-review">
      <h1>Repair Request Details</h1>

      {/* Status Progress */}
      <div className="request-details" style={{ marginBottom: 20 }}>
        <h2>Status Progress</h2>
        {(() => {
          const steps: Array<RepairRequest['status']> = ['pending','approved','in_progress','awaiting_parts','completed'];
          const labelMap: Record<string, string> = {
            pending: 'Pending',
            approved: 'Approved',
            in_progress: 'In Progress',
            awaiting_parts: 'Waiting Parts',
            completed: 'Completed',
            rejected: 'Rejected',
            closed: 'Closed'
          };
          const currentIndex = steps.indexOf(request.status as any);
          const historyByStatus = new Map(
            (request.statusHistory || []).map(entry => [entry.status, entry.timestamp])
          );
          return (
            <div className="progress-steps">
              {steps.map((step, idx) => {
                const ts = historyByStatus.get(step);
                const isCompleted = currentIndex >= 0 ? idx <= currentIndex : false;
                const isActive = currentIndex === idx;
                return (
                  <React.Fragment key={step}>
                    <div className={`step ${isCompleted ? 'completed' : ''} ${isActive ? 'active' : ''}`}>
                      <div className="step-circle">{idx + 1}</div>
                      <div className="step-label">{labelMap[step]}</div>
                      {ts && (
                        <div className="step-time">{new Date(ts).toLocaleString()}</div>
                      )}
                    </div>
                    {idx < steps.length - 1 && (
                      <div className={`step-line ${currentIndex > idx ? 'completed' : ''}`}></div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          );
        })()}
      </div>

      {/* Restore full details section */}
      <div className="request-details">
        <h2>Request Details</h2>
        <div className="detail-grid">
          {/* Request ID removed per request */}
          <div className="detail-item">
            <span className="label">Date:</span>
            <span className="value">{(request.incidentDate ? new Date(request.incidentDate) : new Date(request.submissionDate)).toLocaleDateString()}</span>
          </div>
          <div className="detail-item">
            <span className="label">Site Name:</span>
            <span className="value">{request.hospitalName}</span>
          </div>
          {/* Department removed per request */}
          <div className="detail-item">
            <span className="label">Person In Charge (PIC):</span>
            <span className="value">{request.contactPerson}</span>
          </div>
          <div className="detail-item">
            <span className="label">Manufacturer:</span>
            <span className="value">{parseProblemDescription(request.problemDescription || '').manufacturer || 'Unknown'}</span>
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
            <span className="value">{labelForStatus(request.status)}</span>
          </div>
          <div className="detail-item">
            <span className="label">Submitted:</span>
            <span className="value">{new Date(request.submissionDate).toLocaleString()}</span>
          </div>
        </div>

        {/* Explicit display of Position, Loner's Request, and Delivery Method */}
        <div className="additional-info">
          <h3>Submission Info</h3>
          <div className="detail-grid">
            <div className="detail-item">
              <span className="label">Position:</span>
              <span className="value">{meta.position || 'N/A'}</span>
            </div>
            <div className="detail-item">
              <span className="label">Loner's Request:</span>
              <span className="value">{meta.lonerRequest || 'N/A'}</span>
            </div>
            <div className="detail-item">
              <span className="label">Delivery Method:</span>
              <span className="value">{meta.deliveryMethod || 'N/A'}</span>
            </div>
          </div>
        </div>

        <div className="problem-description">
          <h3>Problem Description</h3>
          <p>{meta.description || request.problemDescription}</p>
        </div>

        {/* Keeping other contextual sections */}
        {request.adminReviewNotes && (
          <div className="admin-notes" style={{ marginTop: 20 }}>
            <h3>Administrator Notes</h3>
            <p>{request.adminReviewNotes}</p>
          </div>
        )}

        {request.assignedTechnician && (
          <div className="assigned-technician" style={{ marginTop: 20 }}>
            <h3>Assigned Technician</h3>
            <p>{typeof request.assignedTechnician === 'string' ? request.assignedTechnician : (request.assignedTechnician?.email || 'Assigned')}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default RepairRequestDetails;
// Ensure module flag for isolatedModules
export {};

// Map internal statuses to user-requested labels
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