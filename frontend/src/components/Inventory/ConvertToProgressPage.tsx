import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { InventoryItem, getInventoryItemById } from '../../services/inventoryService';
import { useAuth } from '../../context/AuthContext';
import { repairService } from '../../services/repairService';
import { toast } from 'react-toastify';
import './InventoryList.css';

const ConvertToProgressPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();

  const [item, setItem] = useState<InventoryItem | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const [hospital, setHospital] = useState<string>('');
  const [department, setDepartment] = useState<string>('Endoscopy');
  const [equipmentType, setEquipmentType] = useState<'endoscopy' | 'xray' | 'mri' | 'ct' | 'ultrasound'>('endoscopy');
  const [model, setModel] = useState<string>('');
  const [serial, setSerial] = useState<string>('');
  const [problem, setProblem] = useState<string>('');
  const [urgency, setUrgency] = useState<'normal' | 'urgent' | 'critical'>('normal');
  const [contactPerson, setContactPerson] = useState<string>('');
  const [contactNumber, setContactNumber] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  // NEW: optional advanced toggle (collapsed by default)
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  useEffect(() => {
    const fetchItem = async () => {
      if (!id) { setError('Missing inventory ID'); setLoading(false); return; }
      try {
        setLoading(true);
        const it = await getInventoryItemById(id);
        setItem(it);
        setHospital(it.name || '');
        setDepartment('Endoscopy');
        setEquipmentType('endoscopy');
        setModel(it.category || '');
        setSerial(it.serialNumber || '');
        const complaint = Array.isArray(it.accessories)
          ? (it.accessories.length ? it.accessories.join(', ') : '')
          : (it.accessories || '');
        setProblem(complaint || `Issue reported for ${it.id}`);
        setUrgency('normal');
        setContactPerson(it.pic || (user?.username || ''));
        setContactNumber('');
        setEmail(user?.email || '');
      } catch (e: any) {
        setError(e?.message || 'Failed to load inventory item');
      } finally {
        setLoading(false);
      }
    };
    fetchItem();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleConvert = async () => {
    if (!item) return;
    try {
      setSaving(true);
      // Ensure Progress cards can show Manufacturer in the title by embedding it in problemDescription
      const finalProblemDescription = [
        `Manufacturer: ${item.manufacturer || '-'}`,
        '',
        problem || '-'
      ].join('\n');

      await repairService.createRepairRequest({
        hospitalName: hospital || '-',
        departmentName: department || 'Endoscopy',
        equipmentType,
        modelNumber: model || '-',
        serialNumber: serial || '-',
        problemDescription: finalProblemDescription,
        urgencyLevel: urgency,
        contactPerson: contactPerson || '-',
        contactNumber: contactNumber || '-',
        email: email || (user?.email || '-'),
        origin: 'inventory',
        inventoryItemId: item.mongoId
      } as any);
      toast.success('Converted to Progress. Request submitted.');
      navigate('/progress?origin=inventory');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to convert to progress');
    } finally {
      setSaving(false);
    }
  };

  const goBack = () => navigate('/inventory');

  return (
    <div className="inventory-table-container" style={{ maxWidth: 960, margin: '0 auto' }}>
      <div className="inv-modal-header" style={{ marginTop: 12 }}>
        <strong>Convert to Progress</strong>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="view-btn" onClick={goBack}>Back to Inventory</button>
        </div>
      </div>

      {loading && <div style={{ padding: 16 }}>Loading item...</div>}
      {error && <div style={{ padding: 16, color: '#c62828' }}>{error}</div>}

      {!loading && item && (
        <>
          {/* Summary card mirroring inventory details */}
          <div className="card" style={{ marginTop: 12 }}>
            <div className="card-header">
              <div className="card-title"><strong>{item.name}</strong></div>
              <div className="card-header-actions">
                <span className={`status-badge ${'status-badge-blue'}`}>{item.status}</span>
              </div>
            </div>
            <div className="card-content">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', rowGap: 8 }}>
                <div>Date Entered</div>
                <div>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '-'}</div>
                <div>Code</div>
                <div>{item.id}</div>
                <div>PIC</div>
                <div>{item.pic || '-'}</div>
                <div>Site Name</div>
                <div>{item.name}</div>
                <div>Model</div>
                <div>{item.category}</div>
                <div>Serial Number</div>
                <div>{item.serialNumber || '-'}</div>
                <div>Manufacturer</div>
                <div>{item.manufacturer || '-'}</div>
                <div>Complain</div>
                <div>{Array.isArray(item.accessories) ? (item.accessories.length ? item.accessories.join(', ') : '-') : (item.accessories || '-')}</div>
              </div>
            </div>
          </div>

          {/* NEW: toggle to optionally edit fields */}
          <div className="inv-modal-actions" style={{ marginTop: 8, borderTop: 'none', justifyContent: 'flex-start' }}>
            <button className="view-btn" onClick={() => setShowAdvanced(v => !v)}>
              {showAdvanced ? 'Hide Fields' : 'Edit Fields (optional)'}
            </button>
          </div>

          {/* Editable convert form - same fields as modal */}
          {showAdvanced && (
            <div className="inv-modal-content" style={{ marginTop: 16 }}>
              <div className="form-grid">
                <div className="form-field">
                  <label>Hospital Name</label>
                  <input className="input-modern" value={hospital} onChange={(e) => setHospital(e.target.value)} />
                </div>
                <div className="form-field">
                  <label>Department</label>
                  <input className="input-modern" value={department} onChange={(e) => setDepartment(e.target.value)} />
                </div>
                <div className="form-field">
                  <label>Equipment Type</label>
                  <select className="select-modern" value={equipmentType} onChange={(e) => setEquipmentType(e.target.value as any)}>
                    <option value="endoscopy">Endoscopy</option>
                    <option value="xray">X-Ray</option>
                    <option value="mri">MRI</option>
                    <option value="ct">CT</option>
                    <option value="ultrasound">Ultrasound</option>
                  </select>
                </div>
                <div className="form-field">
                  <label>Model Number</label>
                  <input className="input-modern" value={model} onChange={(e) => setModel(e.target.value)} />
                </div>
                <div className="form-field">
                  <label>Serial Number</label>
                  <input className="input-modern" value={serial} onChange={(e) => setSerial(e.target.value)} />
                </div>
                <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                  <label>Problem Description</label>
                  <textarea className="textarea-modern" value={problem} onChange={(e) => setProblem(e.target.value)} />
                </div>
                <div className="form-field">
                  <label>Urgency</label>
                  <select className="select-modern" value={urgency} onChange={(e) => setUrgency(e.target.value as any)}>
                    <option value="normal">Normal</option>
                    <option value="urgent">Urgent</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div className="form-field">
                  <label>PIC</label>
                  <input className="input-modern" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} />
                </div>
                <div className="form-field">
                  <label>Contact Number</label>
                  <input className="input-modern" value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} />
                </div>
                <div className="form-field">
                  <label>Email</label>
                  <input className="input-modern" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {/* Permission notice for non-admin users */}
          {!hasRole('admin') && (
            <div style={{ marginTop: 8, color: '#8e44ad' }}>
              Conversion is restricted to admin users. Please contact admin.
            </div>
          )}

          <div className="inv-modal-actions" style={{ marginTop: 8 }}>
            <button className="edit-btn" onClick={handleConvert} disabled={saving || !hasRole('admin')}>Convert</button>
          <button className="view-btn" onClick={goBack} disabled={saving}>Cancel</button>
          </div>
        </>
      )}
    </div>
  );
};

export default ConvertToProgressPage;