import React, { useState, useEffect } from 'react';
import { getAllMaintenanceSchedules, scheduleMaintenance, completeMaintenance } from '../../services/maintenanceService';
import './MaintenanceScheduler.css';

const MaintenanceScheduler: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [equipmentList, setEquipmentList] = useState<any[]>([]);
  const [showScheduleForm, setShowScheduleForm] = useState<boolean>(false);
  const [showCompleteForm, setShowCompleteForm] = useState<boolean>(false);
  const [selectedEquipment, setSelectedEquipment] = useState<any>(null);
  const [formData, setFormData] = useState({
    maintenanceDate: '',
    completionDate: '',
    outcome: 'successful',
    technician: '',
    notes: ''
  });

  useEffect(() => {
    fetchMaintenanceSchedules();
  }, []);

  const fetchMaintenanceSchedules = async () => {
    try {
      setLoading(true);
      const response = await getAllMaintenanceSchedules();
      setEquipmentList((response as any).data);
      setError(null);
    } catch (err) {
      console.error('Error fetching maintenance schedules:', err);
      setError('Failed to load maintenance schedules. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const handleScheduleClick = (equipment: any) => {
    setSelectedEquipment(equipment);
    setShowScheduleForm(true);
    setShowCompleteForm(false);
    setFormData({
      ...formData,
      maintenanceDate: equipment.nextMaintenanceDate 
        ? new Date(equipment.nextMaintenanceDate).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0]
    });
  };

  const handleCompleteClick = (equipment: any) => {
    setSelectedEquipment(equipment);
    setShowScheduleForm(false);
    setShowCompleteForm(true);
    setFormData({
      ...formData,
      completionDate: new Date().toISOString().split('T')[0]
    });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      await scheduleMaintenance({
        equipmentId: selectedEquipment._id,
        maintenanceDate: formData.maintenanceDate,
        notes: formData.notes
      });
      
      setShowScheduleForm(false);
      setSelectedEquipment(null);
      fetchMaintenanceSchedules();
      alert('Maintenance scheduled successfully!');
    } catch (err) {
      console.error('Error scheduling maintenance:', err);
      setError('Failed to schedule maintenance. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      await completeMaintenance({
        equipmentId: selectedEquipment._id,
        completionDate: formData.completionDate,
        outcome: formData.outcome as 'successful' | 'unsuccessful',
        technician: formData.technician,
        notes: formData.notes
      });
      
      setShowCompleteForm(false);
      setSelectedEquipment(null);
      fetchMaintenanceSchedules();
      alert('Maintenance completed successfully!');
    } catch (err) {
      console.error('Error completing maintenance:', err);
      setError('Failed to complete maintenance. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getStatusClass = (status: string) => {
    switch (status) {
      case 'functional':
        return 'status-functional';
      case 'non-functional':
        return 'status-non-functional';
      case 'under-maintenance':
        return 'status-maintenance';
      default:
        return '';
    }
  };

  if (loading && equipmentList.length === 0) {
    return <div className="loading-container">Loading maintenance schedules...</div>;
  }

  return (
    <div className="maintenance-scheduler">
      <h2>Equipment Maintenance Scheduler</h2>
      
      {error && <div className="error-message">{error}</div>}
      
      <div className="controls">
        <button className="refresh-button" onClick={fetchMaintenanceSchedules} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh Schedules'}
        </button>
      </div>

      <div className="equipment-list">
        <table>
          <thead>
            <tr>
              <th>Equipment Name</th>
              <th>Department</th>
              <th>Status</th>
              <th>Last Maintenance</th>
              <th>Next Maintenance</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {equipmentList.map((equipment) => (
              <tr key={equipment._id}>
                <td>{equipment.name}</td>
                <td>{equipment.department}</td>
                <td>
                  <span className={`status-badge ${getStatusClass(equipment.status)}`}>
                    {equipment.status}
                  </span>
                </td>
                <td>
                  {equipment.lastMaintenanceDate 
                    ? new Date(equipment.lastMaintenanceDate).toLocaleDateString() 
                    : 'Not available'}
                </td>
                <td>
                  {equipment.nextMaintenanceDate 
                    ? new Date(equipment.nextMaintenanceDate).toLocaleDateString() 
                    : 'Not scheduled'}
                </td>
                <td className="actions">
                  <button 
                    className="schedule-button"
                    onClick={() => handleScheduleClick(equipment)}
                  >
                    Schedule
                  </button>
                  <button 
                    className="complete-button"
                    onClick={() => handleCompleteClick(equipment)}
                  >
                    Complete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showScheduleForm && selectedEquipment && (
        <div className="modal">
          <div className="modal-content">
            <h3>Schedule Maintenance for {selectedEquipment.name}</h3>
            <form onSubmit={handleScheduleSubmit}>
              <div className="form-group">
                <label htmlFor="maintenanceDate">Maintenance Date:</label>
                <input
                  type="date"
                  id="maintenanceDate"
                  name="maintenanceDate"
                  value={formData.maintenanceDate}
                  onChange={handleInputChange}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="notes">Notes:</label>
                <textarea
                  id="notes"
                  name="notes"
                  value={formData.notes}
                  onChange={handleInputChange}
                  rows={4}
                />
              </div>
              <div className="form-actions">
                <button type="button" onClick={() => setShowScheduleForm(false)}>Cancel</button>
                <button type="submit" disabled={loading}>
                  {loading ? 'Scheduling...' : 'Schedule Maintenance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCompleteForm && selectedEquipment && (
        <div className="modal">
          <div className="modal-content">
            <h3>Complete Maintenance for {selectedEquipment.name}</h3>
            <form onSubmit={handleCompleteSubmit}>
              <div className="form-group">
                <label htmlFor="completionDate">Completion Date:</label>
                <input
                  type="date"
                  id="completionDate"
                  name="completionDate"
                  value={formData.completionDate}
                  onChange={handleInputChange}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="outcome">Outcome:</label>
                <select
                  id="outcome"
                  name="outcome"
                  value={formData.outcome}
                  onChange={handleInputChange}
                  required
                >
                  <option value="successful">Successful</option>
                  <option value="unsuccessful">Unsuccessful</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="technician">Technician:</label>
                <input
                  type="text"
                  id="technician"
                  name="technician"
                  value={formData.technician}
                  onChange={handleInputChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="notes">Notes:</label>
                <textarea
                  id="notes"
                  name="notes"
                  value={formData.notes}
                  onChange={handleInputChange}
                  rows={4}
                />
              </div>
              <div className="form-actions">
                <button type="button" onClick={() => setShowCompleteForm(false)}>Cancel</button>
                <button type="submit" disabled={loading}>
                  {loading ? 'Completing...' : 'Complete Maintenance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MaintenanceScheduler;