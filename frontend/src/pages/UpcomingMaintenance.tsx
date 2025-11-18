import React, { useEffect, useState, useMemo } from 'react';
import { getUpcomingMaintenance, scheduleMaintenance, cancelMaintenance } from '../services/maintenanceService';
import { getMaintenanceForecast } from '../services/analyticsService';
import { useNavigate } from 'react-router-dom';
import { getEquipmentById } from '../services/equipmentService';

interface EquipmentSchedule {
  _id?: string;
  name?: string;
  department?: string;
  serialNumber?: string;
  nextMaintenanceDate?: string;
  status?: string;
}

const UpcomingMaintenance: React.FC = () => {
  const [items, setItems] = useState<EquipmentSchedule[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<'30' | '60' | '90'>('90');
  const [selectedItem, setSelectedItem] = useState<EquipmentSchedule | null>(null);
  const [viewDetails, setViewDetails] = useState<any | null>(null);
  const [showView, setShowView] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [editDate, setEditDate] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [undoInfo, setUndoInfo] = useState<{ item: EquipmentSchedule; prevDate?: string } | null>(null);
  const navigate = useNavigate();

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      let res: any = null;
      try {
        res = await getUpcomingMaintenance();
      } catch (e) {
        // fallback to forecast if upcoming endpoint is unavailable
        res = await getMaintenanceForecast();
      }
      const raw = res as any;
      const list: EquipmentSchedule[] = Array.isArray(raw) ? raw : (raw?.data || []);
      setItems(list || []);
    } catch (err: any) {
      console.error('Failed to load upcoming maintenance', err);
      setError(err?.response?.data?.message || 'Failed to load upcoming maintenance');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    const maxDays = Number(dateFilter);
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + maxDays);

    return (items || [])
      .filter((it) => {
        const nm = (it.name || '').toLowerCase();
        const dept = (it.department || '').toLowerCase();
        const sn = (it.serialNumber || '').toLowerCase();
        const matchesText = !q || nm.includes(q) || dept.includes(q) || sn.includes(q);
        const nd = it.nextMaintenanceDate ? new Date(it.nextMaintenanceDate) : null;
        const withinWindow = !nd || nd <= endDate;
        return matchesText && withinWindow;
      })
      .sort((a, b) => {
        const ad = a.nextMaintenanceDate ? new Date(a.nextMaintenanceDate).getTime() : Infinity;
        const bd = b.nextMaintenanceDate ? new Date(b.nextMaintenanceDate).getTime() : Infinity;
        return ad - bd;
      });
  }, [items, query, dateFilter]);

  const openView = async (it: EquipmentSchedule) => {
    setSelectedItem(it);
    setViewDetails(null);
    setShowView(true);
    try {
      if (it._id) {
        const details = await getEquipmentById(it._id);
        setViewDetails(details);
      }
    } catch (e) {
      // silently ignore, show basic info
    }
  };

  const openEdit = (it: EquipmentSchedule) => {
    setSelectedItem(it);
    const iso = (it.nextMaintenanceDate
      ? new Date(it.nextMaintenanceDate)
      : new Date()).toISOString().split('T')[0];
    setEditDate(iso);
    setShowEdit(true);
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || !selectedItem._id) return;
    try {
      setSaving(true);
      await scheduleMaintenance({ equipmentId: String(selectedItem._id), maintenanceDate: editDate });
      setItems(prev => prev.map(x => (x._id === selectedItem._id ? { ...x, nextMaintenanceDate: new Date(editDate).toISOString() } : x)));
      setShowEdit(false);
      setSelectedItem(null);
    } catch (err) {
      alert('Failed to update maintenance date');
    } finally {
      setSaving(false);
    }
  };

  const openDelete = (it: EquipmentSchedule) => {
    setSelectedItem(it);
    setShowDelete(true);
  };

  const confirmDelete = async () => {
    if (!selectedItem || !selectedItem._id) return;
    try {
      setSaving(true);
      const prevDate = selectedItem.nextMaintenanceDate;
      const prevItem = { ...selectedItem };
      await cancelMaintenance(String(selectedItem._id));
      setItems(prev => prev.filter(x => x._id !== selectedItem._id));
      setUndoInfo({ item: prevItem, prevDate });
      setShowDelete(false);
      setSelectedItem(null);
    } catch (err) {
      alert('Failed to cancel scheduled maintenance');
    } finally {
      setSaving(false);
    }
  };

  const undoDelete = async () => {
    if (!undoInfo || !undoInfo.item._id) return;
    try {
      setSaving(true);
      const maintenanceDate = (undoInfo.prevDate
        ? new Date(undoInfo.prevDate)
        : new Date()).toISOString().split('T')[0];
      await scheduleMaintenance({ equipmentId: String(undoInfo.item._id), maintenanceDate });
      await loadData();
      setUndoInfo(null);
    } catch (err) {
      alert('Failed to undo delete (reschedule maintenance)');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container" style={{ padding: 20 }}>
      {/* Undo banner */}
      {undoInfo && (
        <div style={{ background: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0', padding: '0.75rem', borderRadius: 8, marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>
            <i className="fas fa-undo" style={{ marginRight: 8 }}></i>
            Maintenance canceled for <strong>{undoInfo.item.name || 'Equipment'}</strong>.
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="action-btn" onClick={undoDelete} disabled={saving}>{saving ? 'Undoing...' : 'Undo'}</button>
            <button className="action-btn secondary" onClick={() => setUndoInfo(null)}>Dismiss</button>
          </div>
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>
          <i className="fas fa-calendar-alt" style={{ marginRight: 8 }}></i>
          Upcoming Maintenance
        </h2>
        <button className="action-btn secondary" onClick={() => navigate('/')}>Back to Dashboard</button>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
        <div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, department, or serial number"
            style={{ width: 320, padding: 8, borderRadius: 6, border: '1px solid #D1D5DB' }}
          />
        </div>
        <div>
          <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value as any)} style={{ padding: 8, borderRadius: 6, border: '1px solid #D1D5DB' }}>
            <option value="30">Next 30 days</option>
            <option value="60">Next 60 days</option>
            <option value="90">Next 90 days</option>
          </select>
        </div>
        <div>
          <button className="action-btn" onClick={loadData} disabled={loading}>
            <i className="fas fa-sync-alt" style={{ marginRight: 6 }}></i>
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div style={{ background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA', padding: '0.75rem', borderRadius: 8, marginBottom: 12 }}>
          <i className="fas fa-exclamation-circle" style={{ marginRight: 8 }}></i>
          {error}
        </div>
      )}

      <div className="table-card" style={{ border: '1px solid #E5E7EB', borderRadius: 8 }}>
        <div className="table-header" style={{ padding: 12, borderBottom: '1px solid #E5E7EB', display: 'flex', justifyContent: 'space-between' }}>
          <span>Showing {filtered.length} of {items.length}</span>
        </div>
        <div className="table-container" style={{ padding: 12 }}>
          <table className="data-table" style={{ width: '100%' }}>
            <thead>
              <tr>
                <th>Equipment</th>
                <th>Next Date</th>
                <th>Department</th>
                <th>Serial</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length > 0 ? (
                filtered.map((it) => (
                  <tr key={it._id || `${it.name}-${it.serialNumber}`}>
                    <td>{it.name || 'Equipment'}</td>
                    <td>{it.nextMaintenanceDate ? new Date(it.nextMaintenanceDate).toLocaleDateString() : '-'}</td>
                    <td>{it.department || '—'}</td>
                    <td>{it.serialNumber || '—'}</td>
                    <td>
                      <span className="status-badge scheduled">Scheduled</span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="action-btn small" onClick={() => openView(it)} style={{ marginRight: 8 }}>View</button>
                      <button className="action-btn small" onClick={() => openEdit(it)} style={{ marginRight: 8 }}>Edit</button>
                      <button className="action-btn small danger" onClick={() => openDelete(it)}>Delete</button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 16 }}>
                    <i className="fas fa-info-circle" style={{ marginRight: 6 }}></i>
                    No upcoming items in selected window.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* View Modal */}
      {showView && selectedItem && (
        <div className="modal" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="modal-content" style={{ background: '#fff', padding: 20, borderRadius: 8, width: 520 }}>
            <h3 style={{ marginTop: 0 }}>View Details</h3>
            <div style={{ marginBottom: 12 }}>
              <div><strong>Name:</strong> {viewDetails?.name || selectedItem.name || '-'}</div>
              <div><strong>Department:</strong> {viewDetails?.department || selectedItem.department || '-'}</div>
              <div><strong>Serial:</strong> {viewDetails?.serialNumber || selectedItem.serialNumber || '-'}</div>
              <div><strong>Next Maintenance:</strong> {selectedItem.nextMaintenanceDate ? new Date(selectedItem.nextMaintenanceDate).toLocaleDateString() : '-'}</div>
              {viewDetails?.location && (<div><strong>Location:</strong> {viewDetails.location}</div>)}
              {viewDetails?.vendor && (<div><strong>Vendor:</strong> {viewDetails.vendor}</div>)}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="action-btn secondary" onClick={() => { setShowView(false); setSelectedItem(null); }}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEdit && selectedItem && (
        <div className="modal" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="modal-content" style={{ background: '#fff', padding: 20, borderRadius: 8, width: 520 }}>
            <h3 style={{ marginTop: 0 }}>Edit Maintenance Date</h3>
            <form onSubmit={submitEdit}>
              <div className="form-group" style={{ marginBottom: 12 }}>
                <label htmlFor="editDate">Next Maintenance Date</label>
                <input id="editDate" type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} style={{ width: '100%', padding: 8 }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="action-btn secondary" onClick={() => setShowEdit(false)}>Cancel</button>
                <button type="submit" className="action-btn" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {showDelete && selectedItem && (
        <div className="modal" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="modal-content" style={{ background: '#fff', padding: 20, borderRadius: 8, width: 480 }}>
            <h3 style={{ marginTop: 0 }}>Delete Scheduled Maintenance</h3>
            <p>Are you sure you want to cancel the scheduled maintenance for <strong>{selectedItem.name}</strong>?</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="action-btn secondary" onClick={() => setShowDelete(false)}>No</button>
              <button className="action-btn danger" onClick={confirmDelete} disabled={saving}>{saving ? 'Deleting...' : 'Yes, Delete'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UpcomingMaintenance;