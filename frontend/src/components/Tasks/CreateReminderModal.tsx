import React, { useEffect, useState } from 'react';
import './CreateReminderModal.css';
import { taskService, CreateTaskRequest } from '../../services/taskService';
import { getAllEquipment, Equipment } from '../../services/equipmentService';
import { getMaintenanceForecast } from '../../services/analyticsService';

interface Props {
  onClose: () => void;
  onCreated?: (task: any) => void;
}

const CreateReminderModal: React.FC<Props> = ({ onClose, onCreated }) => {
  const [equipmentList, setEquipmentList] = useState<Equipment[]>([]);
  const [upcoming, setUpcoming] = useState<Equipment[]>([] as any);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    equipmentId: '',
    title: 'Maintenance Reminder',
    description: '',
    scheduledDate: '',
    dueDate: '',
    priority: 'medium' as CreateTaskRequest['priority']
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        const [equipRes, upcomingRes] = await Promise.all([
          getAllEquipment({ page: 1, limit: 100, sortBy: 'nextMaintenanceDate', sortOrder: 'asc' }),
          getMaintenanceForecast()
        ]);
        setEquipmentList(equipRes.data || []);
        const upcomingData = Array.isArray((upcomingRes as any)?.data) ? (upcomingRes as any).data : ((upcomingRes as any) || []);
        setUpcoming(upcomingData);
      } catch (_) {
        setEquipmentList([]);
        setUpcoming([] as any);
      }
    };
    loadData();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const prefillFromUpcoming = (eq: any) => {
    setForm(prev => ({
      ...prev,
      equipmentId: eq._id,
      title: `${eq.name} Maintenance`,
      scheduledDate: eq.nextMaintenanceDate ? new Date(eq.nextMaintenanceDate).toISOString().slice(0,10) : prev.scheduledDate,
      description: prev.description
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.equipmentId || !form.scheduledDate || !form.title) {
      setError('Please select equipment, set a scheduled date, and provide a title.');
      return;
    }
    setLoading(true);
    try {
      const payload: CreateTaskRequest = {
        title: form.title,
        description: form.description || 'Admin maintenance reminder',
        type: 'maintenance',
        priority: form.priority || 'medium',
        equipmentId: form.equipmentId,
        assignedTo: null,
        scheduledDate: form.scheduledDate ? new Date(form.scheduledDate).toISOString() : undefined,
        dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : undefined
      };
      const created = await taskService.createTask(payload);

      // Also schedule maintenance so it appears in Upcoming Maintenance
      try {
        const { scheduleMaintenance } = await import('../../services/maintenanceService');
        await scheduleMaintenance({
          equipmentId: form.equipmentId,
          maintenanceDate: new Date(form.scheduledDate).toISOString(),
          notes: form.description || 'Scheduled via Admin Maintenance Reminder'
        });
      } catch (schedErr) {
        console.warn('Reminder created, but scheduling maintenance failed:', schedErr);
      }

      if (onCreated) onCreated(created);
      onClose();
    } catch (err: any) {
      console.error('Failed to create reminder task', err);
      setError(err?.response?.data?.message || 'Failed to create reminder task');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-content">
        <div className="modal-header">
          <h2>
            <i className="fas fa-bell"></i>
            Admin Maintenance Reminder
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

          <div className="form-group">
            <label htmlFor="equipmentId">Equipment *</label>
            <select id="equipmentId" name="equipmentId" value={form.equipmentId} onChange={handleChange}>
              <option value="">Select equipment...</option>
              {equipmentList.map(eq => (
                <option key={eq._id} value={eq._id}>
                  {eq.name} (SN: {eq.serialNumber})
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <div className="form-group" style={{ flex: 1 }}>
              <label htmlFor="scheduledDate">Scheduled Date *</label>
              <input id="scheduledDate" name="scheduledDate" type="date" value={form.scheduledDate} onChange={handleChange} />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label htmlFor="dueDate">Due Date</label>
              <input id="dueDate" name="dueDate" type="date" value={form.dueDate} onChange={handleChange} />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="title">Title *</label>
            <input id="title" name="title" type="text" value={form.title} onChange={handleChange} placeholder="Maintenance Reminder" />
          </div>

          <div className="form-group">
            <label htmlFor="description">Description</label>
            <textarea id="description" name="description" rows={3} value={form.description} onChange={handleChange} placeholder="Optional details for the reminder" />
          </div>

          <div className="form-group">
            <label htmlFor="priority">Priority</label>
            <select id="priority" name="priority" value={form.priority} onChange={handleChange}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Creating...' : 'Create Reminder'}
            </button>
          </div>
        </form>

        <div className="upcoming-section">
          <div className="upcoming-header">
            <h3><i className="fas fa-calendar-alt"></i> Upcoming Maintenance</h3>
            <span className="upcoming-sub">Create reminders based on scheduled equipment maintenance</span>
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
                      <td>{eq.name || 'Equipment'}</td>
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
            <h3><i className="fas fa-list"></i> All Equipment</h3>
            <span className="upcoming-sub">Browse and select equipment to prefill</span>
          </div>
          <div className="upcoming-list">
            {equipmentList && equipmentList.length > 0 ? (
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
                  {equipmentList.map((eq: any) => (
                    <tr key={eq._id}>
                      <td>{eq.name || 'Equipment'}</td>
                      <td>{eq.nextMaintenanceDate ? new Date(eq.nextMaintenanceDate).toLocaleDateString() : '-'}</td>
                      <td>{eq.department || '—'}</td>
                      <td>
                        <button
                          className="btn btn-mini"
                          onClick={() => setForm(prev => ({
                            ...prev,
                            equipmentId: eq._id,
                            title: `${eq.name} Maintenance`,
                            scheduledDate: eq.nextMaintenanceDate ? new Date(eq.nextMaintenanceDate).toISOString().slice(0,10) : prev.scheduledDate
                          }))}
                          title="Select equipment"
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
                No equipment found.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateReminderModal;