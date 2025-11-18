import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { repairService, RepairRequest } from '../../services/repairService';

const AdminRepairRequestsList: React.FC = () => {
  const [requests, setRequests] = useState<RepairRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const all = await repairService.getAllRepairRequests();
        setRequests(all);
        setError(null);
      } catch (err: any) {
        setError(err?.message || 'Failed to load repair requests');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return <div className="loading">Loading repair requests...</div>;
  }

  if (error) {
    return <div className="error">Error: {error}</div>;
  }

  return (
    <div className="admin-requests-list">
      <h1>Repair Requests</h1>
      {requests.length === 0 ? (
        <div className="empty-state">
          <p>No repair requests found.</p>
        </div>
      ) : (
        <div className="requests-table">
          <table>
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Site Name</th>
                <th>Equipment</th>
                <th>Urgency</th>
                <th>Status</th>
                <th>Assigned Tech</th>
                <th>Submitted</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id}>
                  <td>{r.requestId}</td>
                  <td>{r.hospitalName}</td>
                  <td>{r.equipmentType}</td>
                  <td style={{ textTransform: 'uppercase' }}>{r.urgencyLevel}</td>
                  <td>{labelForStatus(r.status)}</td>
                  <td>{(r as any)?.assignedTechnician?.username || (r as any)?.assignedTechnician?.email || '— Unassigned —'}</td>
                  <td>{new Date(r.submissionDate).toLocaleString()}</td>
                  <td>
                    <Link to={`/admin/repair-requests/${r.id}`}>Open</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AdminRepairRequestsList;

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