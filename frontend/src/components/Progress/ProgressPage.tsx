import React, { useEffect, useMemo, useState } from 'react';
import { repairService, RepairRequest } from '../../services/repairService';
import './ProgressPage.css';
import { formatTimeAgo } from '../../utils/formatters';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';

const STATUS_LABELS: Record<RepairRequest['status'], string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Return Without Repair',
  in_progress: 'Proceed With Repair',
  awaiting_parts: 'Quality Check (QC)',
  completed: 'FER',
  closed: 'Completed'
};

const STATUS_ORDER: Array<RepairRequest['status']> = [
  'pending',
  'approved',
  'in_progress',
  'awaiting_parts',
  'completed',
  'closed',
  'rejected'
];

const ProgressPage: React.FC = () => {
  const [requests, setRequests] = useState<RepairRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const navigate = useNavigate();
const [searchParams, setSearchParams] = useSearchParams();
const activeOrigin = (searchParams.get('origin') as 'inventory' | 'repair_request' | null) || null;
const selectOrigin = (origin: 'inventory' | 'repair_request') => setSearchParams({ origin });
  const { hasRole } = useAuth();

  // Parse metadata from problemDescription (Position, Loner's Request, Delivery Method, Manufacturer)
  const parseMeta = (text: string) => {
    const result: { [key: string]: string } = {};
    const labelPattern = /(Position|Loner's Request|Delivery Method|Manufacturer):\s*([^]*?)(?=\s+(?:Position|Loner's Request|Delivery Method|Manufacturer):|$)/gi;
    let match: RegExpExecArray | null;
    while ((match = labelPattern.exec(text)) !== null) {
      const key = match[1].toLowerCase();
      const value = match[2].trim();
      if (key.includes('position')) result.position = value;
      else if (key.includes("loner's request")) result.lonerRequest = value;
      else if (key.includes('delivery method')) result.deliveryMethod = value;
      else if (key.includes('manufacturer')) {
        const known = ['fujifilm','olympus','pentax','karl storz','stryker','canon','sony'];
        const lower = value.toLowerCase().trim();
        // If value begins with a known brand, keep only the brand portion
        const brand = known.find((b) => lower.startsWith(b));
        let normalized = value;
        if (brand) {
          normalized = brand;
        } else {
          // Otherwise, keep only the first word as a best-effort brand
          normalized = lower.split(/\s+/)[0];
        }
        // Title-case the normalized brand
        const titleCased = normalized
          .split(/\s+/)
          .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : ''))
          .join(' ')
          .trim();
        result.manufacturer = titleCased || 'Unknown';
      }
    }
    return result as { position?: string; lonerRequest?: string; deliveryMethod?: string; manufacturer?: string };
  };

  useEffect(() => {
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await repairService.getAllRepairRequests();
        // Sort by latest update time for smoother UX
        const sorted = [...res].sort((a, b) => {
          const aTs = new Date(a.updatedAt || a.submissionDate).getTime();
          const bTs = new Date(b.updatedAt || b.submissionDate).getTime();
          return bTs - aTs;
        });
        setRequests(sorted);
      } catch (e: any) {
        setError(e?.response?.data?.message || e.message || 'Failed to load progress');
      } finally {
        setLoading(false);
      }
    };
    run();
  }, []);

  const filtered = useMemo(() => {
    return requests.filter((r) => {
      const haystack = `${r.requestId} ${r.hospitalName ?? ''} ${r.departmentName ?? ''} ${r.equipmentType ?? ''} ${r.modelNumber ?? ''} ${r.serialNumber ?? ''} ${r.problemDescription ?? ''}`.toLowerCase();
      const matchesQuery = query ? haystack.includes(query.toLowerCase()) : true;
      const matchesStatus = statusFilter ? r.status === statusFilter : true;
      return matchesQuery && matchesStatus;
    });
  }, [requests, query, statusFilter]);

  const toggleExpand = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const canDelete = hasRole(['admin', 'technician']);

  // Local storage helpers to mark IER proceed events (UI-only)
  const markIERProceed = (requestId: string) => {
    const key = 'ierProceedMap';
    const map = JSON.parse(localStorage.getItem(key) || '{}');
    if (!map[requestId]) {
      map[requestId] = { timestamp: new Date().toISOString() };
      localStorage.setItem(key, JSON.stringify(map));
    }
  };
  const getIERProceed = (requestId: string): { timestamp: string } | null => {
    try {
      const key = 'ierProceedMap';
      const map = JSON.parse(localStorage.getItem(key) || '{}');
      return map[requestId] || null;
    } catch {
      return null;
    }
  };

  const handleDelete = async (req: RepairRequest, entryId?: string) => {
    if (!entryId) return;
    const ok = window.confirm('Delete this progress entry? This cannot be undone.');
    if (!ok) return;
    try {
      const updated = await repairService.deleteStatusHistoryEntry(req.requestId, entryId);
      setRequests((prev) => prev.map((r) => (r.requestId === req.requestId ? updated : r)));
      toast.success('Progress entry deleted');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete entry');
    }
  };

  // Add card-level delete for entire repair request
  const handleDeleteRequest = async (req: RepairRequest) => {
    const ok = window.confirm('Delete this repair request and its history? This cannot be undone.');
    if (!ok) return;
    try {
      await repairService.deleteRepairRequest(req.requestId);
      setRequests((prev) => prev.filter((r) => r.requestId !== req.requestId));
      toast.success('Repair request deleted');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete repair request');
    }
  };

  // Navigate to IER and record a UI-only timeline marker if admin
  const handlePrefillIER = (req: RepairRequest) => {
    try {
      if (hasRole(['admin'])) {
        markIERProceed(req.requestId);
        toast.info('IER noted in timeline');
      }
    } catch {/* ignore */}
    navigate('/report', { state: {
      activeTab: 'initial',
      prefill: {
        requestId: req.requestId,
        equipmentType: req.equipmentType || 'Unknown',
        modelNumber: req.modelNumber || '-',
        serialNumber: req.serialNumber || '-',
        problemDescription: req.problemDescription || '',
        technician: typeof req.assignedTechnician === 'string' 
          ? req.assignedTechnician 
          : (req.assignedTechnician?.username || req.assignedTechnician?.email || '')
      }
    } });
  };

  const renderHistory = (req: RepairRequest) => {
    // Augment history with UI-only IER marker if present
    const ier = getIERProceed(req.requestId);
    const history = [...(req.statusHistory ?? [])];
    if (ier && !history.some((h) => (h.status || '').toUpperCase() === 'IER')) {
      history.push({ status: 'IER', timestamp: ier.timestamp, updatedBy: 'admin', notes: 'Admin proceeded to IER' } as any);
      // Sort by timestamp ascending for display consistency with existing ordering
      history.sort((a: any, b: any) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    }
    if (history.length === 0) {
      return <div className="empty-history">No status history</div>;
    }
    const isExpanded = !!expanded[req.requestId];
    const visible = isExpanded ? history : history.slice(0, 5);
    return (
      <div className="timeline">
        <ol className="timeline-list">
          {visible.map((entry, idx) => (
            <li key={entry._id || idx} className="timeline-item">
              <div className="timeline-dot" />
              <div className="timeline-content">
                <div className="timeline-header">
                  <span className={`status-badge status-${entry.status.replace(' ', '_')}`}>
                    {STATUS_LABELS[(entry.status as RepairRequest['status'])] || entry.status}
                  </span>
                  <span className="timeline-time">{formatTimeAgo(new Date(entry.timestamp))}</span>
                  {canDelete && (
                    <button className="btn-link" onClick={() => handleDelete(req, entry._id)}>Delete</button>
                  )}
                </div>
                {entry.notes && <div className="timeline-notes">{entry.notes}</div>}
                {entry.updatedBy && <div className="timeline-by">by {entry.updatedBy}</div>}
              </div>
            </li>
          ))}
        </ol>
        {history.length > 5 && (
          <button className="btn-link" onClick={() => toggleExpand(req.requestId)}>
            {isExpanded ? 'Show less' : `Show all (${history.length})`}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="progress-page">
      <div className="progress-header">
        <h2>Progress</h2>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <i className="fas fa-search" aria-hidden="true"></i>
          <input
            placeholder="Search by ID, hospital, equipment..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="filter-box">
          <i className="fas fa-filter" aria-hidden="true"></i>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="error-text">{error}</div>}
      {loading ? (
        <div className="loading">Loading progress...</div>
      ) : (
        <>
          {/* Tabs to select specific page */}
          <div className="progress-tabs" style={{ display: 'flex', gap: 8, margin: '8px 0' }}>
            <button
              className={`btn-secondary ${activeOrigin === 'inventory' ? 'active' : ''}`}
              onClick={() => selectOrigin('inventory')}
            >
              Inventory-Request
            </button>
            <button
              className={`btn-secondary ${activeOrigin === 'repair_request' ? 'active' : ''}`}
              onClick={() => selectOrigin('repair_request')}
            >
              Request from Repair Request
            </button>
            {activeOrigin && (
              <button className="btn-secondary" onClick={() => setSearchParams({})}>Show All</button>
            )}
          </div>

          {/* Inventory-origin section */}
          {(!activeOrigin || activeOrigin === 'inventory') && (
            <>
              <div className="progress-header" style={{ marginTop: 8 }}>
                <h3 onClick={() => selectOrigin('inventory')} style={{ cursor: 'pointer' }}>
                  Inventory-Request (from inventory)
                </h3>
              </div>
              <div className="cards">
                {filtered.filter((r) => (r.origin || 'repair_request') === 'inventory').map((req) => {
                  const meta = parseMeta(req.problemDescription || '');
                  return (
                    <div key={req.requestId} className="card">
                      <div className="card-header">
                        <div className="card-title">
                          <strong>{meta.manufacturer || 'Unknown'}</strong>
                        </div>
                        <div className="card-header-actions">
                          {(() => {
                            // Determine display status from latest timeline entry, including IER marker
                            const ier = getIERProceed(req.requestId);
                            const history = [...(req.statusHistory ?? [])];
                            if (ier && !history.some((h) => (h.status || '').toUpperCase() === 'IER')) {
                              history.push({ status: 'IER', timestamp: ier.timestamp } as any);
                            }
                            let displayRaw: string = req.status;
                            if (history.length) {
                              const latest = history.reduce((a: any, b: any) => (
                                new Date(a.timestamp).getTime() > new Date(b.timestamp).getTime() ? a : b
                              ));
                              displayRaw = latest.status;
                            }
                            const displayLabel = STATUS_LABELS[(displayRaw as RepairRequest['status'])] || displayRaw;
                            const displayClass = `status-${String(displayRaw).replace(' ', '_')}`;
                            return (
                              <span className={`status-badge ${displayClass}`}>{displayLabel}</span>
                            );
                          })()}
                          <button className="btn-secondary" onClick={() => navigate(`/repair-requests/${req.requestId}`)}>
                            Track Progress
                          </button>
                          {(['in_progress','completed','approved'] as RepairRequest['status'][]).includes(req.status) && (
                            <button
                              className="btn-secondary"
                              onClick={() => handlePrefillIER(req)}
                            >
                              Prefill IER
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="card-subtitle">
                        <span>{new Date(req.submissionDate).toLocaleString()}</span>
                        <span className="dot">•</span>
                        <span>{req.hospitalName}</span>
                        <span className="dot">•</span>
                        <span>Loner Request: {meta.lonerRequest || 'N/A'}</span>
                      </div>
                      {renderHistory(req)}
                      <div className="card-actions">
                        {canDelete && (
                          <button className="btn-danger" onClick={() => handleDeleteRequest(req)}>Delete</button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {filtered.filter((r) => (r.origin || 'repair_request') === 'inventory').length === 0 && (
                  <div className="empty-state">No inventory-origin requests found</div>
                )}
              </div>
            </>
          )}

          {/* Repair-request-origin section */}
          {(!activeOrigin || activeOrigin === 'repair_request') && (
            <>
              <div className="progress-header" style={{ marginTop: 16 }}>
                <h3 onClick={() => selectOrigin('repair_request')} style={{ cursor: 'pointer' }}>
                  Request (from repair requests)
                </h3>
              </div>
              <div className="cards">
                {filtered.filter((r) => (r.origin || 'repair_request') === 'repair_request').map((req) => {
                  const meta = parseMeta(req.problemDescription || '');
                  return (
                    <div key={req.requestId} className="card">
                      <div className="card-header">
                        <div className="card-title">
                          <strong>{meta.manufacturer || 'Unknown'}</strong>
                        </div>
                        <div className="card-header-actions">
                          {(() => {
                            const ier = getIERProceed(req.requestId);
                            const history = [...(req.statusHistory ?? [])];
                            if (ier && !history.some((h) => (h.status || '').toUpperCase() === 'IER')) {
                              history.push({ status: 'IER', timestamp: ier.timestamp } as any);
                            }
                            let displayRaw: string = req.status;
                            if (history.length) {
                              const latest = history.reduce((a: any, b: any) => (
                                new Date(a.timestamp).getTime() > new Date(b.timestamp).getTime() ? a : b
                              ));
                              displayRaw = latest.status;
                            }
                            const displayLabel = STATUS_LABELS[(displayRaw as RepairRequest['status'])] || displayRaw;
                            const displayClass = `status-${String(displayRaw).replace(' ', '_')}`;
                            return (
                              <span className={`status-badge ${displayClass}`}>{displayLabel}</span>
                            );
                          })()}
                          <button className="btn-secondary" onClick={() => navigate(`/repair-requests/${req.requestId}`)}>
                            Track Progress
                          </button>
                          {(['in_progress','completed','approved'] as RepairRequest['status'][]).includes(req.status) && (
                            <button
                              className="btn-secondary"
                              onClick={() => handlePrefillIER(req)}
                            >
                              Prefill IER
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="card-subtitle">
                        <span>{new Date(req.submissionDate).toLocaleString()}</span>
                        <span className="dot">•</span>
                        <span>{req.hospitalName}</span>
                        <span className="dot">•</span>
                        <span>Loner Request: {meta.lonerRequest || 'N/A'}</span>
                      </div>
                      {renderHistory(req)}
                      <div className="card-actions">
                        {canDelete && (
                          <button className="btn-danger" onClick={() => handleDeleteRequest(req)}>Delete</button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {filtered.filter((r) => (r.origin || 'repair_request') === 'repair_request').length === 0 && (
                  <div className="empty-state">No repair-origin requests found</div>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default ProgressPage;