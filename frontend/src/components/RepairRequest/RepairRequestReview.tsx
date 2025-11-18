import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { repairService, RepairRequest, ReviewRequestData } from '../../services/repairService';
import { userService, Technician } from '../../services/userService';
import { toast } from 'react-toastify';
import './RepairRequestReview.css';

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

const RepairRequestReview: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [request, setRequest] = useState<RepairRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [decision, setDecision] = useState<'approved' | 'rejected'>('approved');
  const [adminNotes, setAdminNotes] = useState('');
  const [technicianId, setTechnicianId] = useState('');
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lonerDecision, setLonerDecision] = useState<'approved' | 'rejected' | null>(null);
  // Add review date state (defaults to today)
  const [reviewDate, setReviewDate] = useState<string>(() => new Date().toISOString().slice(0,10));
  // Track if the technician dropdown has been interacted with
  const [techTouched, setTechTouched] = useState(false);

  const isValidObjectId = (val: string) => /^[a-fA-F0-9]{24}$/.test(val);

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (!id) return;
        
        setLoading(true);
        const data = await repairService.getRepairRequest(id);
        setRequest(data);
        
        // Fetch technicians (API if authenticated, else fallback)
        const techs = await userService.getTechnicians();
        setTechnicians(techs);
        // Prefer currently assigned technician if present and included in the list
        const assignedId = (() => {
          const at = (data as any)?.assignedTechnician;
          if (!at) return undefined;
          if (typeof at === 'object') return at._id || at.id;
          if (typeof at === 'string') return at;
          return undefined;
        })();
        const assignedInList = !!(assignedId && techs.some(t => t.id === String(assignedId)));

        // Default to env-based (if valid) or first valid ObjectId technician; prefer assigned if present in list
        const envDefault = process.env.REACT_APP_DEFAULT_TECHNICIAN_ID;
        const envIsValid = !!(envDefault && isValidObjectId(envDefault));
        const envMatch = envIsValid ? techs.find(t => t.id === envDefault) : undefined;
        const firstValid = techs.find(t => isValidObjectId(t.id));
        const defaultTech = (assignedInList ? String(assignedId) : undefined) || envMatch?.id || firstValid?.id;
        setTechnicianId((prev) => prev || defaultTech || '');
        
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

      if (decision === 'rejected' && !adminNotes.trim()) {
        toast.error('Please provide a rejection reason.');
        setIsSubmitting(false);
        return;
      }
      
      const includeTechId = decision === 'approved' && technicianId && isValidObjectId(technicianId);
      if (decision === 'approved' && technicianId && !isValidObjectId(technicianId)) {
        toast.warn('Selected technician ID is invalid. Approval will proceed without assignment.');
      }

      const notesWithLoner = `${adminNotes}${lonerDecision ? `\nLoner Request: ${lonerDecision === 'approved' ? 'APPROVED' : 'REJECTED'}` : ''}${reviewDate ? `\nReview Date: ${reviewDate}` : ''}`.trim();

      const reviewData: ReviewRequestData = {
        decision,
        adminNotes: notesWithLoner || undefined,
        ...(includeTechId ? { technicianId } : {})
      };
      
      await repairService.reviewRequest(id, reviewData);
      
      toast.success(`Request ${decision === 'approved' ? 'approved' : 'rejected'} successfully`);
      navigate('/admin/repair-requests');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit review');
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

  const meta = parseProblemDescription(request.problemDescription || '');
  const selectedTech = technicianId ? technicians.find(t => t.id === technicianId) : null;

  return (
    <div className="repair-request-review">
      <h1>Review Repair Request</h1>
      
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
          {/* Site Name instead of Hospital */}
          <div className="detail-item">
            <span className="label">Site Name:</span>
            <span className="value">{request.hospitalName}</span>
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
        
        {/* New explicit display of Position, Loner's Request, and Delivery Method */}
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
        
        {/* Remove Contact Information to match details page */}
        {/* <div className="contact-info">
          <h3>Contact Information</h3>
          <p><strong>Contact Person:</strong> {request.contactPerson}</p>
          <p><strong>Contact Number:</strong> {request.contactNumber}</p>
          <p><strong>Email:</strong> {request.email}</p>
        </div> */}
      </div>
      
      <form onSubmit={handleSubmit} className="review-form">
        <h2>Administrator Review</h2>

        {/* New: Key-in Date field */}
        <div className="form-group">
          <label htmlFor="reviewDate">Date</label>
          <input type="date" id="reviewDate" value={reviewDate} onChange={(e) => setReviewDate(e.target.value)} />
        </div>

        <div className="form-group">
          <label>Loner Request Decision</label>
          <div className="decision-buttons">
            <button
              type="button"
              className={`decision-button ${lonerDecision === 'approved' ? 'active' : ''}`}
              onClick={() => setLonerDecision('approved')}
            >
              Approve
            </button>
            <button
              type="button"
              className={`decision-button ${lonerDecision === 'rejected' ? 'active' : ''}`}
              onClick={() => setLonerDecision('rejected')}
            >
              Reject
            </button>
          </div>
        </div>
        
        <div className="form-group">
          <label>Decision</label>
          <div className="decision-buttons">
            <button 
              type="button" 
              className={`decision-button ${decision === 'approved' ? 'active' : ''}`}
              onClick={() => setDecision('approved')}
            >
              Approve
            </button>
            <button 
              type="button" 
              className={`decision-button ${decision === 'rejected' ? 'active' : ''}`}
              onClick={() => setDecision('rejected')}
            >
              Reject
            </button>
          </div>
        </div>
        
        <div className="form-group">
          <label htmlFor="adminNotes">{decision === 'rejected' ? 'Rejection Reason' : 'Administrator Notes'}</label>
          <textarea 
            id="adminNotes"
            value={adminNotes}
            onChange={(e) => setAdminNotes(e.target.value)}
            rows={3}
            placeholder={decision === 'rejected' ? 'Provide the reason for rejection' : 'Add any notes or instructions for the technician'}
          />
        </div>
        
        <div className="form-group">
          <label htmlFor="technicianId">Assign Technician (optional)</label>
          <select 
            id="technicianId"
            value={technicianId}
            onChange={(e) => { setTechnicianId(e.target.value); setTechTouched(true); }}
          >
            <option value="">— Unassigned —</option>
            {/* Include currently assigned technician as an option if not in the fetched list (e.g., when unauthenticated and using dummy list) */}
            {request?.assignedTechnician && (() => {
              const assignedId = typeof request.assignedTechnician === 'object' 
                ? (request.assignedTechnician._id || request.assignedTechnician.id)
                : (typeof request.assignedTechnician === 'string' ? request.assignedTechnician : undefined);
              const assignedLabel = typeof request.assignedTechnician === 'object' 
                ? (request.assignedTechnician.username || request.assignedTechnician.email || 'Assigned Technician')
                : 'Assigned Technician';
              const inList = assignedId && technicians.some(t => t.id === String(assignedId));
              return (!inList && assignedId && isValidObjectId(String(assignedId))) 
                ? <option value={String(assignedId)}>{assignedLabel}</option>
                : null;
            })()}
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          {techTouched && (
            <div className="selected-tech">
              {(() => {
                const assignedLabel = request?.assignedTechnician 
                  ? (request.assignedTechnician.username || request.assignedTechnician.email)
                  : undefined;
                const name = selectedTech?.name || assignedLabel;
                return name ? `Selected: ${name}` : '— Unassigned —';
              })()}
            </div>
          )}
        </div>
        
        <button type="submit" className="submit-button" disabled={isSubmitting}>
          {isSubmitting ? 'Submitting...' : 'Submit Review'}
        </button>
      </form>
    </div>
  );
};

export default RepairRequestReview;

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