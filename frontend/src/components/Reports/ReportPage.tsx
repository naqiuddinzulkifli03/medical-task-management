import React, { useEffect, useMemo, useState } from 'react';
import './ReportPage.css';
import { repairService, type RepairRequest } from '../../services/repairService';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';
import { getInventoryItemById, type InventoryItem } from '../../services/inventoryService';

const ReportPage: React.FC = () => {
  const { hasRole } = useAuth();

  const [requests, setRequests] = useState<RepairRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportType, setReportType] = useState<'initial' | 'final'>('final');
  const [reportState, setReportState] = useState<'all' | 'needs' | 'has'>('all');
  const [inventoryMap, setInventoryMap] = useState<Record<string, InventoryItem>>({});

  useEffect(() => {
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await repairService.getAllRepairRequests();
        setRequests(res);
      } catch (e: any) {
        setError(e?.message || 'Failed to load requests');
      } finally {
        setLoading(false);
      }
    };
    run();
  }, []);

  // When requests load, fetch any linked inventory items so we can enrich rows
  useEffect(() => {
    const fetchLinkedInventory = async () => {
      // Collect unique inventory IDs from requests that originated from inventory
      const ids = Array.from(
        new Set(
          (requests || [])
            .filter((r) => r.origin === 'inventory' && r.inventoryItemId)
            .map((r) => r.inventoryItemId as string)
        )
      );
      if (!ids.length) return;
      try {
        const results = await Promise.all(ids.map((id) => getInventoryItemById(id)));
        const map: Record<string, InventoryItem> = {};
        results.forEach((item, idx) => {
          const key = ids[idx];
          if (key) map[key] = item;
        });
        setInventoryMap(map);
      } catch (e) {
        // non-blocking: if inventory fails, we still show the base requests
        console.warn('Failed to fetch linked inventory items', e);
      }
    };
    fetchLinkedInventory();
  }, [requests]);

  const items = useMemo(() => {
    // Base set by report type
    const base = requests.filter((r) => {
      if (reportType === 'final') return r.status === 'completed';
      // initial: include typical pre-completion states
      return ['approved', 'in_progress', 'awaiting_parts'].includes(r.status);
    });

    // Filter by report presence using correct fields
    const filtered = base.filter((r) => {
      if (reportState === 'all') return true;
      if (reportType === 'final') {
        const hasFinal = Boolean(r.reportPdfUrl);
        return reportState === 'needs' ? !hasFinal : hasFinal;
      }
      const hasInitial = Boolean((r as any).ierDocumentUrl || (r as any).ierUploaded);
      return reportState === 'needs' ? !hasInitial : hasInitial;
    });

    return filtered.slice().sort((a, b) => a.requestId.localeCompare(b.requestId));
  }, [requests, reportType, reportState]);

  // Try to extract Manufacturer from problemDescription when available
  const getManufacturer = (desc?: string) => {
    if (!desc) return '';
    const match = desc.match(/manufacturer\s*:\s*([^\n]+)/i);
    return (match && match[1]) ? match[1].trim() : '';
  };

  const handleUpload = async (req: RepairRequest, file: File | null) => {
    if (!file) return;
    try {
      const type = reportType === 'initial' ? 'ier' : 'final';
      const updated = await repairService.uploadReportPdf(req.requestId, file, type);
      setRequests((prev) => prev.map((r) => (r.requestId === req.requestId ? updated : r)));
      toast.success(type === 'ier' ? 'IER uploaded' : 'Report PDF uploaded');
    } catch (err: any) {
      toast.error(err?.message || 'Upload failed');
    }
  };

  const handleDeletePdf = async (req: RepairRequest) => {
    if (!req.reportPdfUrl) return;
    try {
      const updated = await repairService.updateRepairRequest(req.requestId, { reportPdfUrl: '' });
      setRequests((prev) => prev.map((r) => (r.requestId === req.requestId ? updated : r)));
      toast.success('Report PDF removed');
    } catch (err: any) {
      toast.error(err?.message || 'Delete failed');
    }
  };

  return (
    <div className="report-page">
      <div className="table-card" style={{ marginBottom: 16 }}>
        <div className="table-header">
          <div className="header-left">
            <h3>Reports Table</h3>
            <div className="filter-group" aria-label="Report type filter">
              <button
                className={`segment-btn ${reportType === 'initial' ? 'active' : ''}`}
                onClick={() => setReportType('initial')}
              >Initial Evaluation</button>
              <button
                className={`segment-btn ${reportType === 'final' ? 'active' : ''}`}
                onClick={() => setReportType('final')}
              >Final Evaluation</button>
            </div>
          </div>
          <div className="header-right">
            <div className="state-filter">
              <label htmlFor="reportState">Show</label>
              <select
                id="reportState"
                value={reportState}
                onChange={(e) => setReportState(e.target.value as 'all' | 'needs' | 'has')}
              >
                <option value="all">All</option>
                <option value="needs">Needs Report</option>
                <option value="has">Has Report</option>
              </select>
            </div>
            <span className="count">{items.length} item(s)</span>
          </div>
        </div>
        {error && <div className="error-text">{error}</div>}
        {loading ? (
          <div className="loading">Loading...</div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date Entered</th>
                  <th>Code</th>
                  <th>PIC</th>
                  <th>Site Name</th>
                  <th>Model</th>
                  <th>Serial Number</th>
                  <th>Status</th>
                  <th>Manufacturer</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => {
                  const inv = r.origin === 'inventory' && r.inventoryItemId ? inventoryMap[r.inventoryItemId] : undefined;
                  const dateEntered = inv?.createdAt ? new Date(inv.createdAt).toLocaleDateString() : new Date(r.submissionDate).toLocaleDateString();
                  const displayCode = inv?.id || r.modelNumber || r.requestId;
                  const codeCell = (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span>{displayCode}</span>
                      {inv?.id && (
                        <span className="badge inventory-badge" title={`Linked Inventory: ${inv.id}`}>Inventory</span>
                      )}
                    </div>
                  );
                  const pic = inv?.pic || r.contactPerson || '';
                  const site = inv?.name || r.hospitalName || '';
                  const model = inv?.category || r.modelNumber || '';
                  const serial = inv?.serialNumber || r.serialNumber || '';
                  const manufacturer = inv?.manufacturer || getManufacturer(r.problemDescription) || '';
                  return (
                    <tr key={r.requestId}>
                      <td>{dateEntered}</td>
                      <td>{codeCell}</td>
                      <td>{pic}</td>
                      <td>{site}</td>
                      <td>{model}</td>
                      <td>{serial}</td>
                      <td>{r.status.replace('_', ' ')}</td>
                      <td>{manufacturer}</td>
                      <td>
                        {hasRole(['admin']) ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <label className="btn-secondary" style={{ cursor: 'pointer' }}>
                              Upload
                              <input
                                type="file"
                                accept="application/pdf"
                                style={{ display: 'none' }}
                                onChange={(e) => handleUpload(r, e.target.files?.[0] || null)}
                              />
                            </label>
                            {(() => {
                              const viewUrl = reportType === 'initial' ? (r as any).ierDocumentUrl : r.reportPdfUrl;
                              if (!viewUrl) return null;
                              return (
                                <>
                                  <a className="action-link" href={viewUrl} target="_blank" rel="noopener noreferrer">View</a>
                                  {reportType === 'final' && (
                                    <button className="btn-danger" onClick={() => handleDeletePdf(r)}>Delete</button>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        ) : (
                          (() => {
                            const viewUrl = reportType === 'initial' ? (r as any).ierDocumentUrl : r.reportPdfUrl;
                            return viewUrl ? (
                              <a className="action-link" href={viewUrl} target="_blank" rel="noopener noreferrer">View</a>
                            ) : (
                              <button className="btn-disabled" disabled>View</button>
                            );
                          })()
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ReportPage;