import React, { useEffect, useMemo, useState } from 'react';
import { fetchAuditLogs, fetchAuditLogsAll, AuditLogEntry } from '../../services/auditService';
import './AuditLogPage.css';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';

const AuditLogPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({ action: '', entityType: '', status: '', severity: '' });
  const [exportLoading, setExportLoading] = useState(false);

  const debouncedFilters = useMemo(() => filters, [filters]);

  const renderSeverityBadge = (sev?: string) => {
    const s = (sev || '').toLowerCase();
    const colorMap: Record<string, { background: string; color: string; borderColor: string }> = {
      low: { background: '#d1fae5', color: '#065f46', borderColor: '#10b981' },
      medium: { background: '#fef3c7', color: '#92400e', borderColor: '#f59e0b' },
      high: { background: '#fee2e2', color: '#991b1b', borderColor: '#ef4444' },
      critical: { background: '#fecaca', color: '#7f1d1d', borderColor: '#dc2626' }
    };
    const style = colorMap[s] || { background: '#e5e7eb', color: '#374151', borderColor: '#9ca3af' };
    return (
      <span
        style={{
          display: 'inline-block',
          padding: '0.15rem 0.4rem',
          fontSize: '0.75rem',
          borderRadius: '0.25rem',
          border: `1px solid ${style.borderColor}`,
          background: style.background,
          color: style.color,
          textTransform: 'capitalize'
        }}
      >
        {s || 'n/a'}
      </span>
    );
  };

  useEffect(() => {
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAuditLogs({ page, limit, ...debouncedFilters });
        setLogs(res.logs);
        setTotal(res.total);
      } catch (e: any) {
        setError(e?.response?.data?.message || e.message || 'Failed to load logs');
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [page, limit, debouncedFilters]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  const toRow = (log: AuditLogEntry) => ({
    Time: new Date(log.createdAt).toLocaleString(),
    Action: log.action,
    Entity: log.entityType,
    User: typeof log.user === 'string' ? log.user : (log.user?.email || (log as any).user?.name || (log as any).user?._id || ''),
    Status: log.status || '',
    Severity: log.severity || '',
    Description: log.description || ''
  });

  const exportRowsToPDF = (rows: ReturnType<typeof toRow>[]) => {
    const doc = new jsPDF({ orientation: 'landscape' });
    let y = 15;

    doc.setFontSize(14);
    doc.text('Audit Log Export', 14, y);
    y += 8;

    doc.setFontSize(10);
    const headers = ['Time', 'Action', 'Entity', 'User', 'Status', 'Severity', 'Description'];
    const colX = [14, 74, 100, 128, 178, 200, 222];
    headers.forEach((h, i) => doc.text(h, colX[i], y));
    y += 4;
    doc.setDrawColor(200);
    doc.line(14, y, 280, y);
    y += 4;

    rows.forEach((r) => {
      const values = [r.Time, r.Action, r.Entity, r.User, r.Status, r.Severity, r.Description];
      const wrapped = values.map((val, i) => doc.splitTextToSize(String(val), i === 6 ? 70 : i === 0 ? 54 : 26));
      const max = Math.max(...wrapped.map((arr) => arr.length));
      for (let line = 0; line < max; line++) {
        if (y > 190) { doc.addPage('landscape'); y = 15; }
        wrapped.forEach((arr, i) => doc.text(arr[line] || '', colX[i], y));
        y += 5;
      }
      y += 1;
    });

    doc.save(`audit-log_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleExportPDF = () => {
    try {
      const rows = logs.map(toRow);
      exportRowsToPDF(rows);
    } catch (e) {
      console.error('Export PDF failed', e);
      alert('Failed to export PDF');
    }
  };

  const handleExportXLSX = () => {
    try {
      const rows = logs.map(toRow);
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'AuditLog');
      XLSX.writeFile(wb, `audit-log_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (e) {
      console.error('Export XLSX failed', e);
      alert('Failed to export .xlsx');
    }
  };

  const handleExportAllPDF = async () => {
    setExportLoading(true);
    try {
      const res = await fetchAuditLogsAll({ ...debouncedFilters, limit });
      const rows = res.logs.map(toRow);
      exportRowsToPDF(rows);
    } catch (e) {
      console.error('Export All PDF failed', e);
      alert('Failed to export all filtered as PDF');
    } finally {
      setExportLoading(false);
    }
  };

  const handleExportAllXLSX = async () => {
    setExportLoading(true);
    try {
      const res = await fetchAuditLogsAll({ ...debouncedFilters, limit });
      const rows = res.logs.map(toRow);
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'AuditLog');
      XLSX.writeFile(wb, `audit-log_all_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (e) {
      console.error('Export All XLSX failed', e);
      alert('Failed to export all filtered as .xlsx');
    } finally {
      setExportLoading(false);
    }
  };

  return (
    <div className="audit-log-container">
      <h2 className="audit-title">Audit Log</h2>

      <div className="audit-filters">
        <input
          className="audit-filter-input"
          placeholder="Action"
          value={filters.action}
          onChange={(e) => setFilters({ ...filters, action: e.target.value })}
        />
        <input
          className="audit-filter-input"
          placeholder="Entity Type"
          value={filters.entityType}
          onChange={(e) => setFilters({ ...filters, entityType: e.target.value })}
        />
        <input
          className="audit-filter-input"
          placeholder="Status"
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
        />
        <select
          className="audit-filter-select"
          value={filters.severity}
          onChange={(e) => setFilters({ ...filters, severity: e.target.value })}
        >
          <option value="">Severity</option>
          <option value="low">low</option>
          <option value="medium">medium</option>
          <option value="high">high</option>
          <option value="critical">critical</option>
        </select>
        <button className="audit-filter-btn" onClick={() => setPage(1)}>Apply</button>
        <button className="audit-filter-btn" onClick={() => { setFilters({ action: '', entityType: '', status: '', severity: '' }); setPage(1); }}>Reset</button>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginBottom: '0.5rem' }}>
        <button className="audit-filter-btn" onClick={handleExportPDF} disabled={exportLoading}>Export PDF</button>
        <button className="audit-filter-btn" onClick={handleExportXLSX} disabled={exportLoading}>Export .xlsx</button>
        <button className="audit-filter-btn" onClick={handleExportAllPDF} disabled={exportLoading}>Export All (PDF)</button>
        <button className="audit-filter-btn" onClick={handleExportAllXLSX} disabled={exportLoading}>Export All (.xlsx)</button>
      </div>

      {error && <div className="audit-error">{error}</div>}
      {loading ? (
        <div>Loading...</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: '0.5rem' }}>Time</th>
                <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: '0.5rem' }}>Action</th>
                <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: '0.5rem' }}>Entity</th>
                <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: '0.5rem' }}>User</th>
                <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: '0.5rem' }}>Status</th>
                <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: '0.5rem' }}>Severity</th>
                <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: '0.5rem' }}>Description</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log._id}>
                  <td style={{ padding: '0.5rem', borderBottom: '1px solid #eee' }}>{new Date(log.createdAt).toLocaleString()}</td>
                  <td style={{ padding: '0.5rem', borderBottom: '1px solid #eee' }}>{log.action}</td>
                  <td style={{ padding: '0.5rem', borderBottom: '1px solid #eee' }}>{log.entityType}</td>
                  <td style={{ padding: '0.5rem', borderBottom: '1px solid #eee' }}>{typeof log.user === 'string' ? log.user : (log.user?.email || log.user?._id)}</td>
                  <td style={{ padding: '0.5rem', borderBottom: '1px solid #eee' }}>{log.status}</td>
                  <td style={{ padding: '0.5rem', borderBottom: '1px solid #eee' }}>{renderSeverityBadge(log.severity)}</td>
                  <td style={{ padding: '0.5rem', borderBottom: '1px solid #eee' }}>{log.description}</td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ padding: '0.75rem', textAlign: 'center' }}>No logs found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="audit-pagination">
        <button className="audit-pagination-btn" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button>
        <span>Page {page} / {totalPages}</span>
        <button className="audit-pagination-btn" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
        <select className="audit-pagination-select" value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}>
          <option value={10}>10</option>
          <option value={20}>20</option>
          <option value={50}>50</option>
        </select>
      </div>
    </div>
  );
};

export default AuditLogPage;