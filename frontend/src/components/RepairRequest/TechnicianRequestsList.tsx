import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { repairService, RepairRequest } from '../../services/repairService';
import './TechnicianRequestsList.css';

const TechnicianRequestsList: React.FC = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState<RepairRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const location = useLocation();
  const [hideDone, setHideDone] = useState<boolean>(false);

  // Consistent status labels for technician view
  const STATUS_LABELS: Record<RepairRequest['status'], string> = {
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected',
    in_progress: 'In progress',
    awaiting_parts: 'Awaiting parts',
    completed: 'Completed',
    closed: 'Closed',
  };

  // Extract Manufacturer from problem description lines
  const parseManufacturer = (pd: string | undefined): string | undefined => {
    if (!pd) return undefined;
    const lines = pd.split(/\r?\n/);
    for (const line of lines) {
      const m = line.trim().match(/^Manufacturer:\s*(.*)$/i);
      if (m) {
        const val = (m[1] || '').trim();
        if (val) return val;
      }
    }
    return undefined;
  };

  const formatRelative = (iso: string) => {
    const date = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const sec = Math.floor(diffMs / 1000);
    if (sec < 60) return 'just now';
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min} min ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr} hr${hr > 1 ? 's' : ''} ago`;
    const day = Math.floor(hr / 24);
    if (day < 7) return `${day} day${day > 1 ? 's' : ''} ago`;
    return date.toLocaleDateString();
  };

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await repairService.getAllRepairRequests();
      setRequests(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load requests');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Refetch when returning from workflow with refresh flag or location key changes
  useEffect(() => {
    if ((location.state as any)?.refresh) {
      load();
    }
  }, [location.key, location.state, load]);

  const handleRefresh = async () => {
    await load();
  };

  const myRequests = useMemo(() => {
    if (!user) return [];
    const mine = requests.filter((r) => {
      const assigned = r.assignedTechnician;
      const myId = user._id;
      if (!assigned) return false;
      if (typeof assigned === 'string') return assigned === myId;
      if (typeof assigned === 'object' && assigned) {
        return assigned._id === myId || assigned.id === myId || assigned.userId === myId;
      }
      return false;
    });
    return hideDone ? mine.filter(r => !(r.status === 'completed' || r.status === 'closed')) : mine;
  }, [requests, user, hideDone]);

  if (loading) {
    return <div className="loading">Loading your assigned repair requests...</div>;
  }

  if (error) {
    return <div className="error">Error: {error}</div>;
  }

  return (
    <div className="technician-requests-list">
      <div className="header-row">
        <h1>My Assigned Repairs</h1>
        <div className="header-actions">
          <label className="toggle-done">
            <input
              type="checkbox"
              checked={hideDone}
              onChange={(e) => setHideDone(e.target.checked)}
            />
            <span>Hide completed</span>
          </label>
          <button className="refresh-button" onClick={handleRefresh} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>
      {myRequests.length === 0 ? (
        <div className="empty-state">
          <p>No repair requests are currently assigned to you.</p>
        </div>
      ) : (
        <div className="requests-grid">
          {myRequests.map((r) => (
            <div className="request-card" key={r.id}>
              <div className="card-header">
                <div className="request-id">#{r.requestId}</div>
                <span className={`urgency-pill ${r.urgencyLevel}`}>
                  {String(r.urgencyLevel).toUpperCase()}
                </span>
              </div>
              <div className="card-body">
                <div className="row">
                  <span className="label">Hospital</span>
                  <span className="value">{r.hospitalName}</span>
                </div>
                <div className="row">
                  <span className="label">Manufacturer</span>
                  <span className="value">{parseManufacturer(r.problemDescription) || 'Unknown'}</span>
                </div>
                <div className="row">
                  <span className="label">Status</span>
                  <span className={`status-badge status-${r.status}`}>
                    {STATUS_LABELS[r.status] || r.status.replace('_', ' ')}
                  </span>
                </div>
              </div>
              <div className="card-footer">
                <span className="submitted" title={new Date(r.submissionDate).toLocaleString()}>
                  Submitted {formatRelative(r.submissionDate)}
                </span>
                <Link className="open-link" to={`/technician/repair-requests/${r.id}`}>Open</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TechnicianRequestsList;