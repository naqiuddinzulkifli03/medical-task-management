import React, { useEffect, useState } from 'react';
import '../Tasks/CreateReminderModal.css';
import { getAllEquipment, Equipment } from '../../services/equipmentService';
import { getMaintenanceForecast } from '../../services/analyticsService';
import { scheduleMaintenance, getUpcomingMaintenance } from '../../services/maintenanceService';
import { getInventory, InventoryItem, updateInventoryItem } from '../../services/inventoryService';
import { createEquipment } from '../../services/equipmentService';

interface Props {
  onClose: () => void;
  onScheduled?: (equipment: any) => void;
  // Optional prefill props to support inventory-driven scheduling
  initialEquipmentId?: string;
  matchName?: string; // try to match an equipment by name
  initialDate?: string;
}

const ScheduleMaintenanceModal: React.FC<Props> = ({ onClose, onScheduled, initialEquipmentId, matchName, initialDate }) => {
  const [equipmentList, setEquipmentList] = useState<Equipment[]>([]);
  const [upcoming, setUpcoming] = useState<Equipment[]>([] as any);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [selectedInventoryItem, setSelectedInventoryItem] = useState<InventoryItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [equipmentFilter, setEquipmentFilter] = useState('');

  const [form, setForm] = useState({
    equipmentId: initialEquipmentId || '',
    maintenanceDate: initialDate || '',
    notes: ''
  });

  const availableEquipment = (equipmentList && equipmentList.length > 0) ? equipmentList : upcoming;

  const loadUpcomingMaintenance = async () => {
    // Prefer upcoming maintenance from maintenance API; fallback to analytics forecast
    let upcomingRes: any = null;
    try {
      upcomingRes = await getUpcomingMaintenance();
    } catch (e) {
      try {
        upcomingRes = await getMaintenanceForecast();
      } catch (err) {
        upcomingRes = [];
      }
    }

    // maintenance/upcoming returns { success, count, data }; analytics returns { success, data } or array
    const upcomingRaw = (upcomingRes as any);
    const upcomingData = Array.isArray(upcomingRaw)
      ? upcomingRaw
      : (Array.isArray(upcomingRaw?.data) ? upcomingRaw.data : []);

    setUpcoming(upcomingData);
  };

  useEffect(() => {
    const loadData = async () => {
      // Fetch equipment list; if unauthorized or fails, keep empty and rely on upcoming fallback
      let equipRes: any = null;
      try {
        equipRes = await getAllEquipment({ page: 1, limit: 100, sortBy: 'nextMaintenanceDate', sortOrder: 'asc' });
      } catch (e) {
        console.warn('Equipment list unavailable, will use upcoming fallback');
        equipRes = null;
      }

      // Load upcoming maintenance
      await loadUpcomingMaintenance();

      // Fetch inventory items for inventory-first selection
      let invRes: InventoryItem[] = [];
      try {
        invRes = await getInventory();
      } catch (e) {
        invRes = [];
      }

      const equipData = equipRes ? ((equipRes as any).data || equipRes) : [];

      setEquipmentList(equipData);
      setInventoryItems(invRes);

      // If no explicit equipmentId but a match name is provided, try to preselect by name
      if (!initialEquipmentId && matchName && Array.isArray(equipData) && equipData.length > 0) {
        const tgt = matchName.toLowerCase();
        const match = equipData.find((eq: any) => {
          const nm = (eq?.name || '').toLowerCase();
          return nm === tgt || nm.includes(tgt);
        }) || upcoming.find((eq: any) => {
          const nm = (eq?.name || '').toLowerCase();
          return nm === tgt || nm.includes(tgt);
        });
        if (match?._id) {
          setForm(prev => ({
            ...prev,
            equipmentId: match._id,
            maintenanceDate: match.nextMaintenanceDate ? new Date(match.nextMaintenanceDate).toISOString().slice(0,10) : prev.maintenanceDate
          }));
        }
      }
    };

    setLoading(true);
    loadData().finally(() => setLoading(false));
  }, [initialEquipmentId, matchName, initialDate]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (error) setError(null);
    if (success) setSuccess(null);
  };

  const normalize = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();

  const filterEquipmentByText = (text: string, list: any[]) => {
    const tgt = normalize(text);
    return (list || []).filter((eq: any) => {
      const nm = normalize(eq?.name || '');
      return nm.includes(tgt) || tgt.includes(nm) || nm.split(' ').some(w => tgt.includes(w));
    });
  };

  const prefillFromUpcoming_old = (eq: any) => {
    setForm(prev => ({
      ...prev,
      equipmentId: eq?._id || prev.equipmentId,
      maintenanceDate: eq?.nextMaintenanceDate ? new Date(eq.nextMaintenanceDate).toISOString().slice(0,10) : prev.maintenanceDate
    }));
    setShowPicker(false);
  };

  const selectFromInventory = async (item: InventoryItem) => {
    setSelectedInventoryItem(item);
    // If item is already linked to equipment, use it directly
    if (item.linkedEquipmentId) {
      setForm(prev => ({ ...prev, equipmentId: item.linkedEquipmentId! }));
      setShowPicker(false);
      setError(null);
      return;
    }
    // Attempt a name-based match
    const pool = [ ...(equipmentList || []), ...(upcoming || []) ];
    const matches = filterEquipmentByText(item.name, pool);
    if (matches.length > 0 && matches[0]?._id) {
      const match = matches[0];
      setForm(prev => ({
        ...prev,
        equipmentId: match._id || prev.equipmentId || '',
        maintenanceDate: match.nextMaintenanceDate ? new Date(match.nextMaintenanceDate).toISOString().slice(0,10) : prev.maintenanceDate
      }));
      setError(null);
      setShowPicker(false);
      return;
    }
    // No match: auto-create minimal equipment from inventory
    try {
      const todayISO = new Date().toISOString().slice(0,10);
      const nextISO = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().slice(0,10);
      const payload = {
        name: item.name,
        serialNumber: item.id || `SN-${item.mongoId}`,
        model: item.category || 'Unknown Model',
        manufacturer: 'Unknown',
        department: 'General',
        purchaseDate: todayISO,
        nextMaintenanceDate: form.maintenanceDate || nextISO,
        location: 'Inventory',
        specifications: {}
      };
      const created = await createEquipment(payload as any);
      const createdEq: any = created;
      const createdId = createdEq?._id || (createdEq as any)?.id;
      if (!createdId) {
        throw new Error('Failed to create equipment from inventory');
      }
      // Link inventory to created equipment
      const updated = await updateInventoryItem(item.mongoId, { linkedEquipmentId: createdId });
      setInventoryItems(prev => prev.map(it => it.mongoId === updated.mongoId ? updated : it));
      setSelectedInventoryItem(updated);
      // Update equipment list state so the newly created shows up if needed
      setEquipmentList(prev => {
        if (!prev) return [createdEq];
        return [createdEq, ...prev];
      });
      // Set form and clear error/picker
      setForm(prev => ({ ...prev, equipmentId: String(createdId) }));
      setShowPicker(false);
      setError(null);
    } catch (e: any) {
      console.error('Auto-create equipment failed:', e);
      setEquipmentFilter(item.name);
      setShowPicker(true);
      setError('No exact match found. Pick the correct equipment below.');
    }
  };

  const chooseEquipment = async (eq: any) => {
    if (!eq?._id) return;
    setForm(prev => ({
      ...prev,
      equipmentId: eq._id || prev.equipmentId || '',
      maintenanceDate: eq.nextMaintenanceDate ? new Date(eq.nextMaintenanceDate).toISOString().slice(0,10) : prev.maintenanceDate
    }));
    setShowPicker(false);
    setError(null);
    // Persist inventory ↔ equipment link for future scheduling
    if (selectedInventoryItem) {
      try {
        const updated = await updateInventoryItem(selectedInventoryItem.mongoId, { linkedEquipmentId: eq._id });
        setInventoryItems(prev => prev.map(it => it.mongoId === updated.mongoId ? updated : it));
        setSelectedInventoryItem(updated);
      } catch (e) {
        console.warn('Failed to link inventory to equipment', e);
      }
    }
  };

  const prefillFromUpcoming = (eq: any) => {
    setForm(prev => ({
      ...prev,
      equipmentId: (eq?._id || prev.equipmentId || ''),
      maintenanceDate: eq?.nextMaintenanceDate ? new Date(eq.nextMaintenanceDate).toISOString().slice(0,10) : prev.maintenanceDate
    }));
    setShowPicker(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!form.equipmentId || !form.maintenanceDate) {
      setError('Please select equipment and set a maintenance date.');
      return;
    }
    setLoading(true);
    try {
      const res = await scheduleMaintenance({
        equipmentId: form.equipmentId,
        maintenanceDate: new Date(form.maintenanceDate).toISOString(),
        notes: form.notes || 'Scheduled via Inventory'
      });

      // Decrement inventory quantity only after successful scheduling
      // Removed quantity decrement since quantity field is deprecated
      await loadUpcomingMaintenance();

      setSuccess('Maintenance scheduled. Inventory linked.');
      if (onScheduled) onScheduled((res as any)?.data || res);
    } catch (err: any) {
      console.error('Failed to schedule maintenance', err);
      setError(err?.response?.data?.message || 'Failed to schedule maintenance');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-content">
        <div className="modal-header">
          <h2>
            <i className="fas fa-calendar-plus"></i>
            Schedule Maintenance
          </h2>
          <button className="close-btn" onClick={onClose} aria-label="Close">
            <i className="fas fa-times"></i>
          </button>
        </div>

        <form className="reminder-form" onSubmit={handleSubmit}>
          {error && (
            <div style={{
              background: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA',
              padding: '0.75rem', borderRadius: 8, marginBottom: '0.75rem'
            }}>
              <i className="fas fa-exclamation-circle" style={{ marginRight: 8 }}></i>
              {error}
            </div>
          )}

          {success && (
            <div style={{
              background: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0',
              padding: '0.75rem', borderRadius: 8, marginBottom: '0.75rem'
            }}>
              <i className="fas fa-check-circle" style={{ marginRight: 8 }}></i>
              {success}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="equipmentId">Equipment *</label>
            <select id="equipmentId" name="equipmentId" value={form.equipmentId} onChange={handleChange}>
              <option value="">Select equipment...</option>
              {availableEquipment.map(eq => (
                <option key={eq._id} value={eq._id}>
                  {`${(eq.name || '').split(/[\s_-]+/).map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')} • ${eq.department || '—'} (SN: ${eq.serialNumber}) — ${eq.status ? String(eq.status).toLowerCase() : '—'}`}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="maintenanceDate">Maintenance Date *</label>
            <input id="maintenanceDate" name="maintenanceDate" type="date" value={form.maintenanceDate} onChange={handleChange} />
          </div>

          <div className="form-group">
            <label htmlFor="notes">Notes</label>
            <textarea id="notes" name="notes" rows={3} value={form.notes} onChange={handleChange} placeholder="Optional notes for scheduling" />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Scheduling...' : 'Schedule'}
            </button>
          </div>
        </form>

        {showPicker && (
          <div style={{ border: '1px solid #E5E7EB', borderRadius: 8, padding: '12px', marginTop: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <i className="fas fa-search" style={{ color: '#6B7280' }}></i>
              <strong>Select Equipment</strong>
            </div>
            <input
              type="text"
              value={equipmentFilter}
              onChange={(e) => setEquipmentFilter(e.target.value)}
              placeholder="Search equipment..."
              style={{ width: '100%', padding: '8px', borderRadius: 6, border: '1px solid #D1D5DB', marginBottom: 8 }}
            />
            <div style={{ maxHeight: 200, overflowY: 'auto' }}>
              {(filterEquipmentByText(equipmentFilter, equipmentList.length ? equipmentList : upcoming)).map((eq: any) => (
                <div key={eq._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #F3F4F6' }}>
                  <div>
                    <div style={{ fontWeight: 500 }}>{(eq.name || '').split(/[\s_-]+/).map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')}</div>
                    <div style={{ fontSize: 12, color: '#6B7280' }}>SN: {eq.serialNumber} • {eq.department}</div>
                  </div>
                  <button className="btn btn-mini" onClick={() => chooseEquipment(eq)}>Pick</button>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
              <button className="btn btn-secondary" onClick={() => setShowPicker(false)}>Cancel</button>
            </div>
          </div>
        )}

        {/* Upcoming and Inventory sections */}
        <div className="upcoming-section">
          <div className="upcoming-header">
            <h3><i className="fas fa-calendar-alt"></i> Upcoming Maintenance</h3>
            <span className="upcoming-sub">Prefill date from forecasted schedules</span>
          </div>
          <div className="upcoming-list">
            {upcoming && upcoming.length > 0 ? (
              <table className="upcoming-table">
                <thead>
                  <tr>
                    <th>Equipment</th>
                    <th>Next Date</th>
                    <th>Department</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {upcoming.map((eq: any) => (
                    <tr key={eq._id}>
                      <td>{eq.name ? eq.name.split(/[\s_-]+/).map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : 'Equipment'}</td>
                      <td>{eq.nextMaintenanceDate ? new Date(eq.nextMaintenanceDate).toLocaleDateString() : '-'}</td>
                      <td>{eq.department || '—'}</td>
                      <td>
                        <button className="btn btn-mini" onClick={() => prefillFromUpcoming(eq)} title="Use this schedule">
                          Use
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="empty-upcoming">
                <i className="fas fa-info-circle"></i>
                No upcoming maintenance found.
              </div>
            )}
          </div>
        </div>

        <div className="upcoming-section">
          <div className="upcoming-header">
            <h3><i className="fas fa-list"></i> Inventory</h3>
            <span className="upcoming-sub">Browse inventory and select equipment to prefill</span>
          </div>
          <div className="upcoming-list">
            {inventoryItems && inventoryItems.length > 0 ? (
              <table className="upcoming-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Category</th>
                    <th>Last Checked</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {inventoryItems.map((it: InventoryItem) => (
                    <tr key={it.mongoId}>
                      <td>{it.name}</td>
                      <td>{it.category}</td>
                      <td>{it.lastChecked ? new Date(it.lastChecked).toLocaleDateString() : '-'}</td>
                      <td>
                        <button
                          className="btn btn-mini"
                          onClick={() => selectFromInventory(it)}
                          title="Select inventory item"
                        >
                          Select
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="empty-upcoming">
                <i className="fas fa-info-circle"></i>
                No inventory items found.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ScheduleMaintenanceModal;