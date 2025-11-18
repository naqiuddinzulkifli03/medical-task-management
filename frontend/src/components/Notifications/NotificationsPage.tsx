import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './NotificationsPage.css';
import { repairService, RepairRequest } from '../../services/repairService';
import { toast } from 'react-toastify';
import { useAuth } from '../../context/AuthContext';

// Helper to extract structured metadata from problemDescription
function extractMeta(desc?: string): { manufacturer?: string; lonerRequest?: 'Yes'|'No'|undefined } {
  const text = desc || '';
  const mMatch = text.match(/Manufacturer\s*:\s*([^\n|]+)/i);
  const lMatch = text.match(/Loner'?s?\s*Request\s*:\s*(Yes|No)/i);
  const raw = mMatch ? mMatch[1].trim() : undefined;
  let manufacturer: string | undefined = raw;
  if (raw) {
    const lower = raw.toLowerCase().trim();
    const known = ['fujifilm','olympus','pentax','karl storz','stryker','canon','sony'];
    const brand = known.find((b) => lower.startsWith(b));
    const normalized = brand ? brand : lower.split(/\s+/)[0];
    manufacturer = normalized.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  }
  const lonerRequest = lMatch ? (lMatch[1].trim() as 'Yes'|'No') : undefined;
  return { manufacturer, lonerRequest };
}

const NotificationsPage: React.FC = () => {
  const [requests, setRequests] = useState<RepairRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('updatedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [viewScope, setViewScope] = useState<'pending' | 'all'>('pending');
  const [showUnreadOnly, setShowUnreadOnly] = useState<boolean>(false);
  const [showResubmissionsOnly, setShowResubmissionsOnly] = useState<boolean>(false);
  const [reorderMode, setReorderMode] = useState<boolean>(false);
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    // Reset pagination when filters change
    setCursor(null);
    setHasMore(true);
    setRequests([]);
    loadRequests(true);
    const interval = setInterval(() => loadRequests(true), 60000);
    return () => clearInterval(interval);
  }, [statusFilter, sortBy, sortOrder, viewScope]);

  const loadRequests = async (reset = false) => {
    try {
      setLoading(true);
      const s = statusFilter ? statusFilter.split(',').map((x) => x.trim()).filter(Boolean) : undefined;
      if (user?.role === 'staff') {
        const { items, nextCursor } = await repairService.getMyRepairRequests({
          status: s,
          limit: 25,
          cursor: reset ? undefined : cursor || undefined,
          sortBy,
          sortOrder
        });
        setRequests((prev) => reset ? items : [...prev, ...items]);
        setCursor(nextCursor || null);
        setHasMore(Boolean(nextCursor));
      } else if (viewScope === 'all') {
        const { items, nextCursor } = await repairService.getAllRepairRequestsPaged({
          status: s,
          limit: 25,
          cursor: reset ? undefined : cursor || undefined,
          sortBy,
          sortOrder
        });
        setRequests((prev) => reset ? items : [...prev, ...items]);
        setCursor(nextCursor || null);
        setHasMore(Boolean(nextCursor));
      } else {
        const { items, nextCursor } = await repairService.getPendingRepairRequestsPaged({
          status: s,
          limit: 25,
          cursor: reset ? undefined : cursor || undefined,
          sortBy,
          sortOrder
        });
        setRequests((prev) => reset ? items : [...prev, ...items]);
        setCursor(nextCursor || null);
        setHasMore(Boolean(nextCursor));
      }
    } catch (error) {
      toast.error(user?.role === 'staff' ? 'Failed to load my requests' : (viewScope === 'all' ? 'Failed to load all requests' : 'Failed to load pending requests'));
      console.error('Error loading requests:', error);
    } finally {
      setLoading(false);
    }
  };

  const getUrgencyBadgeClass = (urgency: RepairRequest['urgencyLevel']) => {
    const classes = {
      normal: 'badge-blue',
      urgent: 'badge-orange',
      critical: 'badge-red'
    };
    return classes[urgency];
  };

  const isResubmission = (r: RepairRequest) => {
    if (r.status !== 'pending') return false;
    const history = Array.isArray(r.statusHistory) ? r.statusHistory : [];
    const lastRejected = [...history].reverse().find(h => h.status === 'rejected');
    return Boolean(lastRejected);
  };

  const baseRequests = showUnreadOnly
    ? requests.filter((r) => !repairService.isRead(r.requestId))
    : requests;

  const visibleRequests = showResubmissionsOnly
    ? baseRequests.filter(isResubmission)
    : baseRequests;

  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === 'readRequests') {
        // Trigger re-render to refresh unread indicators
        setRequests((prev) => [...prev]);
      }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  return (
    <div className="notifications-page">
      <div className="notifications-header">
        <h2>{user?.role === 'staff' ? 'My Repair Requests' : (viewScope === 'all' ? 'All Repair Requests' : 'Pending Repair Requests')}</h2>
        <div className="request-count" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span>{`${requests.length} item(s)`}</span>
          <span className="badge" style={{ background: '#e0f2ff', color: '#0369a1', padding: '2px 8px', borderRadius: 12, fontSize: 12 }}>
            {`${repairService.getUnreadCount(requests)} unread`}
          </span>
        </div>
      </div>

      <div className="toolbar" style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {user?.role !== 'staff' && (
          <div className="view-box" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>View</label>
            <select value={viewScope} onChange={(e) => setViewScope(e.target.value as 'pending' | 'all')} style={{ minWidth: 160, padding: '6px 8px' }}>
              <option value="pending">Pending</option>
              <option value="all">All</option>
            </select>
          </div>
        )}
        <div className="filter-box" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>Status</label>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ minWidth: 180, padding: '6px 8px' }}>
            <option value="">All</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="in_progress">In Progress</option>
            <option value="awaiting_parts">Awaiting Parts</option>
            <option value="completed">Completed</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        <div className="sort-box" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>Sort by</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} style={{ minWidth: 180, padding: '6px 8px' }}>
              <option value="updatedAt">Last Updated</option>
              <option value="submissionDate">Submitted</option>
              <option value="status">Status</option>
              <option value="queueOrder">Queue Order</option>
            </select>
            <select value={sortOrder} onChange={(e) => setSortOrder(e.target.value as any)} style={{ minWidth: 120, padding: '6px 8px' }}>
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </div>
        </div>
         <div className="unread-toggle" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
           <label>
             <input type="checkbox" checked={showUnreadOnly} onChange={(e) => setShowUnreadOnly(e.target.checked)} />
             Unread only
           </label>
         </div>
         <div className="resubmission-toggle" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
           <label>
             <input type="checkbox" checked={showResubmissionsOnly} onChange={(e) => setShowResubmissionsOnly(e.target.checked)} />
             Resubmissions only
           </label>
         </div>
        {user?.role === 'admin' && (
          reorderMode ? (
            <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
              <button
                className="btn-primary"
                disabled={(visibleRequests.length || requests.length) === 0}
                onClick={async () => {
                  try {
                    const source = visibleRequests.length ? visibleRequests : requests;
                    if (!source.length) {
                      toast.error('No requests to reorder');
                      return;
                    }
                    const order = source.map(r => r.requestId);
                    await repairService.setRepairQueueOrder(order);
                    toast.success('Queue order saved');
                    setReorderMode(false);
                    // Ensure subsequent loads honor explicit order
                    setSortBy('queueOrder');
                    await loadRequests(true);
                  } catch (err: any) {
                    toast.error(err?.message || 'Failed to save order');
                  }
                }}
              >
                Save Order
              </button>
              <button className="btn-secondary" onClick={() => { setReorderMode(false); loadRequests(true); }}>Cancel</button>
            </div>
          ) : (
            <button
              className="btn-secondary"
              style={{ display: 'inline-flex', width: 'auto', padding: '6px 12px', fontSize: 12, borderRadius: 8 }}
              onClick={() => {
                if (!visibleRequests.length && !requests.length) {
                  toast.info('No requests available to reorder');
                  return;
                }
                setReorderMode(true);
                setSortBy('queueOrder');
              }}
            >
              Edit Order
            </button>
          )
        )}
        {requests.length > 0 && (
          <button
            className="btn-secondary"
            style={{ display: 'inline-flex', width: 'auto', padding: '6px 12px', fontSize: 12, borderRadius: 8 }}
            onClick={() => {
              const key = 'readRequests';
              const readRequests = JSON.parse(localStorage.getItem(key) || '{}');
              requests.forEach((r) => { readRequests[r.requestId] = true; });
              localStorage.setItem(key, JSON.stringify(readRequests));
              toast.success('Marked all as read');
              // Force a state update to recompute unread count
              setRequests((prev) => [...prev]);
            }}
          >
            Mark all as read
          </button>
        )}
      </div>

      {loading && requests.length === 0 && (
        <div className="loading">{user?.role === 'staff' ? 'Loading my requests...' : (viewScope === 'all' ? 'Loading all requests...' : 'Loading pending requests...')}</div>
      )}

      {requests.length === 0 && !loading ? (
        <div className="no-requests">{user?.role === 'staff' ? 'No repair requests found' : (viewScope === 'all' ? 'No repair requests found' : 'No pending repair requests')}</div>
      ) : (
        <div className="requests-list">
          {visibleRequests.map((request, idx) => {
            const meta = extractMeta(request.problemDescription);
            return (
              <div
                key={request.requestId}
                className="request-card"
                draggable={reorderMode}
                onDragStart={(e) => {
                  if (!reorderMode) return;
                  e.dataTransfer.setData('text/plain', String(idx));
                }}
                onDragOver={(e) => { if (reorderMode) e.preventDefault(); }}
                onDrop={(e) => {
                  if (!reorderMode) return;
                  e.preventDefault();
                  const fromIndex = Number(e.dataTransfer.getData('text/plain'));
                  const toIndex = idx;
                  if (isNaN(fromIndex)) return;
                  const next = [...visibleRequests];
                  const [moved] = next.splice(fromIndex, 1);
                  next.splice(toIndex, 0, moved);
                  // Reflect in the full requests array preserving others
                  const ids = next.map(r => r.requestId);
                  const reordered = [...requests].sort((a, b) => {
                    const ia = ids.indexOf(a.requestId);
                    const ib = ids.indexOf(b.requestId);
                    if (ia === -1 && ib === -1) return 0;
                    if (ia === -1) return 1;
                    if (ib === -1) return -1;
                    return ia - ib;
                  });
                  setRequests(reordered);
                }}
                style={reorderMode ? { cursor: 'grab' } : undefined}
              >
                <div className="request-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
                  <span className={`urgency-badge ${getUrgencyBadgeClass(request.urgencyLevel)}`}>
                    {request.urgencyLevel.toUpperCase()}
                  </span>
                  <span className={`status-badge status-${request.status}`}>
                    {(() => {
                      const map: Record<string, string> = {
                        pending: 'Pending',
                        approved: 'Approved',
                        in_progress: 'Proceed With Repair',
                        awaiting_parts: 'Quality Check (QC)',
                        rejected: 'Return Without Repair',
                        completed: 'FER',
                        closed: 'Completed'
                      };
                      return map[request.status] || request.status.replace('_', ' ').toUpperCase();
                    })()}
                  </span>
                </div>
                <div className="request-date">
                  {new Date(request.updatedAt || request.submissionDate).toLocaleString()}
                </div>

                <div className="request-body">
                  <div className="request-info">
                    <h3>Manufacturer: {meta.manufacturer || 'N/A'}</h3>
                    <p className="hospital">{request.hospitalName}</p>
                    <p className="loner">Loner Request: {meta.lonerRequest ?? 'N/A'}</p>
                  </div>
                </div>

                <div className="request-actions">
                  <button
                    className="btn-secondary"
                    onClick={() => navigate(`/repair-requests/${request.requestId}`)}
                  >
                    Track Progress
                  </button>
                  {user?.role === 'admin' && request.status === 'pending' && (
                    <button
                      className="btn-primary"
                      onClick={() => navigate(`/admin/repair-requests/${request.requestId}`)}
                    >
                      Process Request
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasMore && (
        <div style={{ marginTop: 16 }}>
          <button className="btn-secondary" disabled={loading} onClick={() => loadRequests(false)}>
            {loading ? 'Loading...' : 'Load More'}
          </button>
        </div>
      )}
      {/* Quick processing modal removed per request; navigation restored */}
    </div>
  );
};

export default NotificationsPage;