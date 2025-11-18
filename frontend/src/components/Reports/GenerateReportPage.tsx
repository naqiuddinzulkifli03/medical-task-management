import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { repairService, type RepairRequest } from '../../services/repairService';
import './GenerateReportPage.css';

const GenerateReportPage: React.FC = () => {
  const [requests, setRequests] = useState<RepairRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');

  useEffect(() => {
    let isMounted = true;
    const fetchRequests = async () => {
      try {
        setLoading(true);
        const data = await repairService.getAllRepairRequests();
        if (!isMounted) return;
        setRequests(data);
        setError(null);
      } catch (err) {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : 'Failed to load repair requests');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchRequests();
    return () => { isMounted = false; };
  }, []);

  const completedRequests = useMemo(() => {
    const base = requests.filter(r => r.status === 'completed');
    if (!search.trim()) return base;
    const q = search.toLowerCase();
    return base.filter(r => (
      r.requestId.toLowerCase().includes(q) ||
      r.hospitalName.toLowerCase().includes(q) ||
      r.departmentName.toLowerCase().includes(q) ||
      r.equipmentType.toLowerCase().includes(q) ||
      r.modelNumber.toLowerCase().includes(q) ||
      r.serialNumber.toLowerCase().includes(q)
    ));
  }, [requests, search]);

  const formatDate = (iso?: string) => {
    if (!iso) return '-';
    try {
      const d = new Date(iso);
      return d.toLocaleString();
    } catch {
      return iso;
    }
  };

  return (
    <div className="generate-report-page">
      <div className="header">
        <h1>Report</h1>
        <p className="subtitle">Create and manage evaluation reports. Final reports apply to completed requests.</p>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <i className="fas fa-search" aria-hidden="true"></i>
          <input
            type="text"
            placeholder="Search by Request ID, Hospital, Equipment..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {loading && (
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading repair requests...</p>
        </div>
      )}

      {!loading && error && (
        <div className="error-container">
          <i className="fas fa-exclamation-triangle"></i>
          <h3>Failed to load repair requests</h3>
          <p className="error-message">{error}</p>
        </div>
      )}

      {!loading && !error && (
        <div className="table-card">
          <div className="table-header">
            <h3>Completed Repair Requests</h3>
            <span className="count">{completedRequests.length} item(s)</span>
          </div>
          {completedRequests.length === 0 ? (
            <div className="empty-state">
              <i className="fas fa-file-alt"></i>
              <h3>No completed requests found</h3>
              <p>Once a repair request is marked completed, it will appear here for report generation.</p>
            </div>
          ) : (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Request ID</th>
                    <th>Hospital</th>
                    <th>Department</th>
                    <th>Equipment</th>
                    <th>Model</th>
                    <th>Serial</th>
                    <th>Submitted</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {completedRequests.map((r) => (
                    <tr key={r.requestId}>
                      <td>{r.requestId}</td>
                      <td>{r.hospitalName}</td>
                      <td>{r.departmentName}</td>
                      <td>{r.equipmentType}</td>
                      <td>{r.modelNumber}</td>
                      <td>{r.serialNumber}</td>
                      <td>{formatDate(r.submissionDate)}</td>
                      <td>
                        <Link
                          className="action-link"
                          to={`/repair-requests/${r.id}/generate-report`}
                          title="Generate final report"
                        >
                          <i className="fas fa-file-signature"></i> Generate
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default GenerateReportPage;