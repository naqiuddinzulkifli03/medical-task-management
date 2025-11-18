import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import './InventoryList.css';
import {
  InventoryItem,
  InventoryStatus,
  getInventory,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem
} from '../../services/inventoryService';
import { useAuth } from '../../context/AuthContext';
import ScheduleMaintenanceModal from '../Maintenance/ScheduleMaintenanceModal';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { repairService } from '../../services/repairService';

// Updated status options per request
const statusOptions: InventoryStatus[] = [
  'IER (Quotation)',
  'Waiting For Confirmation',
  'Proceed With Repair',
  'Quality Check (QC)',
  'Return With Repair',
  'FER'
];

const InventoryList: React.FC = () => {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const [showAdd, setShowAdd] = useState<boolean>(false);
  const [newCode, setNewCode] = useState<string>('');
  const [newName, setNewName] = useState<string>('');
  const [newCategory, setNewCategory] = useState<string>('');
  const [newStatus, setNewStatus] = useState<InventoryStatus>('IER (Quotation)');
  const [newPIC, setNewPIC] = useState<string>('');
  const [newManufacturer, setNewManufacturer] = useState<string>('');
  const [newAccessories, setNewAccessories] = useState<string>('');
  const [newSerialNumber, setNewSerialNumber] = useState<string>('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSerialNumber, setEditSerialNumber] = useState<string>('');
  const [editStatus, setEditStatus] = useState<InventoryStatus>('IER (Quotation)');
  const [selected, setSelected] = useState<InventoryItem | null>(null);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<'' | InventoryStatus>('');
  const [sortKey, setSortKey] = useState<'id' | 'name' | 'category' | 'serialNumber' | 'status' | 'createdAt'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Schedule maintenance state
  const [showSchedule, setShowSchedule] = useState<boolean>(false);
  const [scheduleItem, setScheduleItem] = useState<InventoryItem | null>(null);

  // Convert to Progress state
  const [showConvert, setShowConvert] = useState<boolean>(false);
  const [convertItem, setConvertItem] = useState<InventoryItem | null>(null);
  const [convHospital, setConvHospital] = useState<string>('');
  const [convDepartment, setConvDepartment] = useState<string>('Endoscopy');
  const [convEquipmentType, setConvEquipmentType] = useState<'endoscopy' | 'xray' | 'mri' | 'ct' | 'ultrasound'>('endoscopy');
  const [convModel, setConvModel] = useState<string>('');
  const [convSerial, setConvSerial] = useState<string>('');
  const [convProblem, setConvProblem] = useState<string>('');
  const [convUrgency, setConvUrgency] = useState<'normal' | 'urgent' | 'critical'>('normal');
  const [convContactPerson, setConvContactPerson] = useState<string>('');
  const [convContactNumber, setConvContactNumber] = useState<string>('');
  const [convEmail, setConvEmail] = useState<string>('');

  const navigate = useNavigate();
  const { hasRole, user } = useAuth();
  // Allow technicians to delete inventory items in addition to admins
  const canDelete = hasRole(['admin', 'technician']);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await getInventory();
        setItems(list);
      } catch (e: any) {
        setError(e?.message || 'Failed to load inventory');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Lock background scroll when any modal is open
  useEffect(() => {
    const anyModalOpen = showAdd || !!selected || showSchedule || showConvert;
    if (anyModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [showAdd, selected, showSchedule, showConvert]);

  // Close modals on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showAdd) {
          setShowAdd(false);
          resetAddForm();
        }
        if (selected) {
          setSelected(null);
        }
        if (showSchedule) {
          setShowSchedule(false);
          setScheduleItem(null);
        }
        if (showConvert) {
          setShowConvert(false);
          setConvertItem(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAdd, selected, showSchedule, showConvert]);

  const resetAddForm = () => {
    setNewCode('');
    setNewName('');
    setNewCategory('');
    setNewStatus('IER (Quotation)');
    setNewPIC('');
    setNewManufacturer('');
    setNewAccessories('');
    setNewSerialNumber('');
  };

  const openConvert = (item: InventoryItem) => {
    setConvertItem(item);
    setConvHospital(item.name || '');
    setConvDepartment('Endoscopy');
    setConvEquipmentType('endoscopy');
    setConvModel(item.category || '');
    setConvSerial(item.serialNumber || '');
    const complaint = Array.isArray(item.accessories)
      ? (item.accessories.length ? item.accessories.join(', ') : '')
      : (item.accessories || '');
    setConvProblem(complaint || `Issue reported for ${item.id}`);
    setConvUrgency('normal');
    setConvContactPerson(item.pic || (user?.username || ''));
    setConvContactNumber('');
    setConvEmail(user?.email || '');
    setShowConvert(true);
  };

  const handleConvertToProgress = async () => {
    if (!convertItem) return;
    if (!hasRole('admin')) {
      toast.error('Insufficient permissions');
      return;
    }
    try {
      setSaving(true);
      const payload = {
        hospitalName: convHospital || '-',
        departmentName: convDepartment || 'Endoscopy',
        equipmentType: convEquipmentType,
        modelNumber: convModel || '-',
        serialNumber: convSerial || '-',
        problemDescription: convProblem || '-',
        urgencyLevel: convUrgency,
        contactPerson: convContactPerson || '-',
        contactNumber: convContactNumber || '-',
        email: convEmail || (user?.email || '-'),
        // Tag origin and link to inventory item
        origin: 'inventory',
        inventoryItemId: convertItem.mongoId
      } as const;
      await repairService.createRepairRequest(payload as any);
      toast.success('Converted to Progress. Request submitted.');
      setShowConvert(false);
      setConvertItem(null);
      navigate('/progress');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to convert to progress');
    } finally {
      setSaving(false);
    }
  };

  const handleAddItem = async () => {
    if (!newCode || !newName || !newCategory) {
      setError('Please fill code, name and category');
      return;
    }
    try {
      setSaving(true);
      const created = await createInventoryItem({
        code: newCode.trim(),
        name: newName.trim(),
        category: newCategory.trim(),
        status: newStatus,
        serialNumber: newSerialNumber.trim() || undefined,
        pic: newPIC.trim() || undefined,
        manufacturer: newManufacturer.trim() || undefined,
        accessories: newAccessories
          ? newAccessories.split(',').map((s) => s.trim()).filter(Boolean)
          : undefined
      });
      setItems((prev) => [created, ...prev]);
      setShowAdd(false);
      resetAddForm();
      setNotice({ type: 'success', message: `Item ${created.id} created` });
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Failed to add item');
      setNotice({ type: 'error', message: 'Failed to add item' });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item: InventoryItem) => {
    setEditingId(item.mongoId);
    setEditSerialNumber(item.serialNumber || '');
    setEditStatus(item.status);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditSerialNumber('');
    setEditStatus('IER (Quotation)');
  };

  const saveEdit = async () => {
    if (!editingId) return;
    try {
      setSaving(true);
      const updated = await updateInventoryItem(editingId, {
        serialNumber: editSerialNumber.trim() || undefined,
        status: editStatus
      });
      setItems((prev) => prev.map((it) => (it.mongoId === updated.mongoId ? updated : it)));
      setEditingId(null);
      setNotice({ type: 'success', message: `Item ${updated.id} updated` });
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Failed to save changes');
      setNotice({ type: 'error', message: 'Failed to save changes' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: InventoryItem) => {
    if (!window.confirm(`Delete item ${item.id}?`)) return;
    try {
      setSaving(true);
      await deleteInventoryItem(item.mongoId);
      setItems((prev) => prev.filter((it) => it.mongoId !== item.mongoId));
      setNotice({ type: 'success', message: `Item ${item.id} deleted` });
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || 'Failed to delete item');
      setNotice({ type: 'error', message: 'Failed to delete item' });
    } finally {
      setSaving(false);
    }
  };

  // Open schedule modal for a specific inventory item
  const startSchedule = (item: InventoryItem) => {
    setScheduleItem(item);
    setShowSchedule(true);
  };

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  const displayItems = useMemo(() => {
    let list = [...items];
    if (searchTerm.trim()) {
      const s = searchTerm.trim().toLowerCase();
      list = list.filter((i) =>
        i.id.toLowerCase().includes(s) ||
        i.name.toLowerCase().includes(s) ||
        i.category.toLowerCase().includes(s)
      );
    }
    if (filterStatus) {
      list = list.filter((i) => i.status === filterStatus);
    }
    list.sort((a, b) => {
      const va = String((a as any)[sortKey] ?? '').toLowerCase();
      const vb = String((b as any)[sortKey] ?? '').toLowerCase();
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }, [items, searchTerm, filterStatus, sortKey, sortDir]);

  const getStatusBadgeClass = (status: InventoryStatus) => {
    const classes: Record<InventoryStatus, string> = {
      available: 'status-badge-blue',
      in_use: 'status-badge-blue',
      maintenance: 'status-badge-orange',
      'IER (Quotation)': 'status-badge-blue',
      'Waiting For Confirmation': 'status-badge-orange',
      'Proceed With Repair': 'status-badge-green',
      'Quality Check (QC)': 'status-badge-blue',
      'Return With Repair': 'status-badge-orange',
      FER: 'status-badge-green'
    };
    return classes[status] || 'status-badge-blue';
  };

  return (
    <div className="inventory-list">
      <div className="inventory-header">
        <h2>Inventory List</h2>
        <button className="add-item-btn" onClick={() => setShowAdd((s) => !s)} disabled={saving}>+ Add New Item</button>
      </div>

      {notice && (
        <div className={`notice ${notice.type === 'success' ? 'notice-success' : 'notice-error'}`}>
          {notice.message}
        </div>
      )}

      {error && (
        <div style={{ color: '#c0392b', marginBottom: 12 }}>{error}</div>
      )}

      {/* Modern Add New Item Modal */}
      {showAdd && createPortal(
        (
          <div className="inv-modal-overlay" onClick={() => { if (!saving) { setShowAdd(false); resetAddForm(); } }}>
            <div className="inv-modal inv-add-modal" onClick={(e) => e.stopPropagation()}>
              <div className="inv-modal-header">
                <strong>Add New Item</strong>
                <button className="view-btn" onClick={() => { setShowAdd(false); resetAddForm(); }} disabled={saving}>Close</button>
              </div>
              <div className="inv-modal-content">
                <div className="form-grid">
                  <div className="form-field">
                    <label>Code</label>
                    <input
                      className="input-modern"
                      placeholder="e.g., INV004"
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label>Site Name</label>
                    <input
                      className="input-modern"
                      placeholder="e.g., Hospital Ampang"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label>Model</label>
                    <input
                      className="input-modern"
                      placeholder="e.g., Olympus GIF-H190 Gastroscope"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label>Serial Number</label>
                    <input
                      className="input-modern"
                      placeholder="e.g., SN-OLY-1234567"
                      value={newSerialNumber}
                      onChange={(e) => setNewSerialNumber(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label>PIC</label>
                    <input
                      className="input-modern"
                      placeholder="Person In Charge"
                      value={newPIC}
                      onChange={(e) => setNewPIC(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label>Manufacturer</label>
                    <input
                      className="input-modern"
                      placeholder="e.g., Olympus"
                      value={newManufacturer}
                      onChange={(e) => setNewManufacturer(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label>Complain</label>
                    <input
                      className="input-modern"
                      placeholder="Describe complaint or issue"
                      value={newAccessories}
                      onChange={(e) => setNewAccessories(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label>Status</label>
                    <select
                      className="select-modern"
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value as InventoryStatus)}
                    >
                      {statusOptions.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              <div className="inv-modal-actions">
                <button className="edit-btn" onClick={handleAddItem} disabled={saving}>Save</button>
                <button className="view-btn" onClick={() => { setShowAdd(false); resetAddForm(); }} disabled={saving}>Cancel</button>
              </div>
            </div>
          </div>
        ),
        document.body
      )}

      <div className="inventory-table-container">
        {loading ? (
          <div style={{ padding: 16 }}>Loading inventory...</div>
        ) : (
          <>
            <div className="inventory-filters">
              <input
                className="filter-input"
                placeholder="Search by ID, site name, model"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <select className="filter-select" value={filterStatus} onChange={(e) => setFilterStatus((e.target.value || '') as any)}>
                <option value="">All statuses</option>
                {statusOptions.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select className="filter-select" value={sortKey} onChange={(e) => setSortKey(e.target.value as any)}>
                <option value="id">Sort by code</option>
                <option value="name">Sort by site name</option>
                <option value="category">Sort by model</option>
                <option value="serialNumber">Sort by serial number</option>
                <option value="status">Sort by status</option>
                <option value="createdAt">Sort by date entered</option>
              </select>
              <button className="filter-btn" onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}>
                {sortDir === 'asc' ? 'Asc' : 'Desc'}
              </button>
            </div>
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Date Entered</th>
                  <th>Code</th>
                  <th>PIC</th>
                  <th>Site Name</th>
                  <th>Model</th>
                  <th>Serial Number</th>
                  <th>Manufacturer</th>
                  <th>Status</th>
                  <th>Complain</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayItems.map((item) => (
                  <tr key={item.mongoId}>
                    <td>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '-'}</td>
                    <td>{item.id}</td>
                    <td>{item.pic || '-'}</td>
                    <td>{item.name}</td>
                    <td>{item.category}</td>
                    <td>
                      {editingId === item.mongoId ? (
                        <input
                          className="input-modern"
                          value={editSerialNumber}
                          onChange={(e) => setEditSerialNumber(e.target.value)}
                        />
                      ) : (
                        item.serialNumber || '-'
                      )}
                    </td>
                    <td>{item.manufacturer || '-'}</td>
                    <td>
                      {editingId === item.mongoId ? (
                        <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as InventoryStatus)}>
                          {statusOptions.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      ) : (
                        <span className={`status-badge ${getStatusBadgeClass(item.status)}`}>
                          {item.status}
                        </span>
                      )}
                    </td>
                    <td>{Array.isArray(item.accessories) ? (item.accessories.length ? item.accessories.join(', ') : '-') : (item.accessories || '-')}</td>
                    <td>
                      <div className="action-buttons">
                        {editingId === item.mongoId ? (
                          <>
                            <button className="edit-btn" onClick={saveEdit}>Save</button>
                            <button className="view-btn" onClick={cancelEdit}>Cancel</button>
                          </>
                        ) : (
                          <>
                            <button className="edit-btn" onClick={() => startEdit(item)}>Edit</button>
                            <button className="view-btn" onClick={() => setSelected(item)}>View</button>
                             <button
                                className="edit-btn"
                                onClick={() => {
                                  if (hasRole('admin')) {
                                    navigate(`/inventory/convert/${item.mongoId}`);
                                  } else {
                                    toast.error('Insufficient permissions');
                                  }
                                }}
                              >
                                Proceed to Progress
                              </button>
                              {!hasRole('admin') && (
                                <span style={{ marginLeft: 8, color: '#888' }}>You do not have permission</span>
                              )}
                             {canDelete && (
                               <button className="delete-btn" onClick={() => handleDelete(item)}>Delete</button>
                             )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {displayItems.length === 0 && (
                  <tr>
                    <td colSpan={10} style={{ textAlign: 'center', color: '#616161' }}>No items found</td>
                  </tr>
                )}
              </tbody>
            </table>

            {selected && createPortal(
              (
                <div className="inv-modal-overlay" onClick={() => setSelected(null)}>
                  <div className="inv-modal" onClick={(e) => e.stopPropagation()}>
                    <div className="inv-modal-header">
                      <strong>Item Details</strong>
                      <button className="view-btn" onClick={() => setSelected(null)}>Close</button>
                    </div>
                    <div className="inv-modal-content">
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', rowGap: 8 }}>
                        <div>ID</div>
                        <div>{selected.id}</div>
                        <div>Date Entered</div>
                        <div>{selected.createdAt ? new Date(selected.createdAt).toLocaleDateString() : '-'}</div>
                        <div>PIC</div>
                        <div>{selected.pic || '-'}</div>
                        <div>Site Name</div>
                        <div>{selected.name}</div>
                        <div>Model</div>
                        <div>{selected.category}</div>
                        <div>Serial Number</div>
                        <div>{selected.serialNumber || '-'}</div>
                        <div>Manufacturer</div>
                        <div>{selected.manufacturer || '-'}</div>
                        <div>Status</div>
                        <div>{selected.status}</div>
                        <div>Complain</div>
                        <div>{Array.isArray(selected.accessories) ? (selected.accessories.length ? selected.accessories.join(', ') : '-') : (selected.accessories || '-')}</div>
                      </div>
                    </div>
                  </div>
                </div>
              ),
              document.body
            )}

            {/* Schedule Maintenance modal, prefilled by inventory item name */}
            {showSchedule && scheduleItem && createPortal(
              (
                <ScheduleMaintenanceModal
                  onClose={() => { setShowSchedule(false); setScheduleItem(null); }}
                  onScheduled={() => { setShowSchedule(false); setScheduleItem(null); }}
                  matchName={scheduleItem.name}
                />
              ),
              document.body
            )}

            {/* Convert to Progress modal */}
            {showConvert && convertItem && createPortal(
              (
                <div className="inv-modal-overlay" onClick={() => { if (!saving) { setShowConvert(false); setConvertItem(null); } }}>
                  <div className="inv-modal inv-convert-modal" onClick={(e) => e.stopPropagation()}>
                    <div className="inv-modal-header">
                      <strong>Convert to Progress</strong>
                      <button className="view-btn" onClick={() => { setShowConvert(false); setConvertItem(null); }} disabled={saving}>Close</button>
                    </div>
                    <div className="inv-modal-content">
                      <div className="form-grid">
                        <div className="form-field">
                          <label>Hospital Name</label>
                          <input className="input-modern" value={convHospital} onChange={(e) => setConvHospital(e.target.value)} />
                        </div>
                        <div className="form-field">
                          <label>Department</label>
                          <select className="select-modern" value={convDepartment} onChange={(e) => setConvDepartment(e.target.value)}>
                            <option value="Endoscopy">Endoscopy</option>
                            <option value="Radiology">Radiology</option>
                            <option value="General">General</option>
                          </select>
                        </div>
                        <div className="form-field">
                          <label>Equipment Type</label>
                          <select className="select-modern" value={convEquipmentType} onChange={(e) => setConvEquipmentType(e.target.value as any)}>
                            <option value="endoscopy">Endoscopy</option>
                            <option value="xray">X-Ray</option>
                            <option value="mri">MRI</option>
                            <option value="ct">CT</option>
                            <option value="ultrasound">Ultrasound</option>
                          </select>
                        </div>
                        <div className="form-field">
                          <label>Model</label>
                          <input className="input-modern" value={convModel} onChange={(e) => setConvModel(e.target.value)} />
                        </div>
                        <div className="form-field">
                          <label>Serial Number</label>
                          <input className="input-modern" value={convSerial} onChange={(e) => setConvSerial(e.target.value)} />
                        </div>
                        <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                          <label>Problem Description</label>
                          <textarea className="textarea-modern" value={convProblem} onChange={(e) => setConvProblem(e.target.value)} />
                        </div>
                        <div className="form-field">
                          <label>Urgency</label>
                          <select className="select-modern" value={convUrgency} onChange={(e) => setConvUrgency(e.target.value as any)}>
                            <option value="normal">Normal</option>
                            <option value="urgent">Urgent</option>
                            <option value="critical">Critical</option>
                          </select>
                        </div>
                        <div className="form-field">
                          <label>PIC</label>
                          <input className="input-modern" value={convContactPerson} onChange={(e) => setConvContactPerson(e.target.value)} />
                        </div>
                        <div className="form-field">
                          <label>Contact Number</label>
                          <input className="input-modern" value={convContactNumber} onChange={(e) => setConvContactNumber(e.target.value)} />
                        </div>
                        <div className="form-field">
                          <label>Email</label>
                          <input className="input-modern" value={convEmail} onChange={(e) => setConvEmail(e.target.value)} />
                        </div>
                      </div>
                    </div>
                    <div className="inv-modal-actions">
                      <button className="edit-btn" onClick={handleConvertToProgress} disabled={saving}>Convert</button>
                      <button className="view-btn" onClick={() => { setShowConvert(false); setConvertItem(null); }} disabled={saving}>Cancel</button>
                    </div>
                  </div>
                </div>
              ),
              document.body
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default InventoryList;