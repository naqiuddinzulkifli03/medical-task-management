import React from 'react';
import './TaskCard.css';

export interface Task {
  id: string;
  title: string;
  dueDate: Date;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'pending' | 'in_progress' | 'waiting_for_parts' | 'completed';
  equipment: {
    id: string;
    name: string;
    serialNumber: string;
  };
  description: string;
}

interface TaskCardProps {
  task: Task;
  onStatusChange: (taskId: string, newStatus: Task['status']) => void;
  onViewDetails: (taskId: string) => void;
  onEdit: (taskId: string) => void;
}

const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onStatusChange,
  onViewDetails,
  onEdit
}) => {
  const getPriorityColor = (priority: Task['priority']) => {
    const colors = {
      low: '#10B981',
      medium: '#F59E0B',
      high: '#EF4444',
      critical: '#7F1D1D'
    };
    return colors[priority];
  };

  const getStatusBadgeClass = (status: Task['status']) => {
    const classes = {
      pending: 'status-badge-yellow',
      in_progress: 'status-badge-blue',
      waiting_for_parts: 'status-badge-orange',
      completed: 'status-badge-green'
    };
    return classes[status];
  };

  const formatDueDate = (date: Date) => {
    const now = new Date();
    const dueDate = new Date(date);
    const diffTime = dueDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Due today';
    if (diffDays === 1) return 'Due tomorrow';
    if (diffDays === -1) return 'Due yesterday';
    if (diffDays < -1) return `Overdue by ${Math.abs(diffDays)} days`;
    return `Due in ${diffDays} days`;
  };

  return (
    <div className="task-card">
      <div className="task-card-header">
        <div className="task-priority" style={{ backgroundColor: getPriorityColor(task.priority) }}>
          {task.priority.toUpperCase()}
        </div>
        <div className={`status-badge ${getStatusBadgeClass(task.status)}`}>
          {task.status.replace('_', ' ')}
        </div>
      </div>

      <h3 className="task-title">{task.title}</h3>
      
      <div className="task-equipment">
        <span className="label">Equipment:</span>
        <span className="value">{task.equipment.name}</span>
        <span className="serial-number">SN: {task.equipment.serialNumber}</span>
      </div>

      <p className="task-description">{task.description}</p>

      <div className="task-due-date">
        {formatDueDate(task.dueDate)}
      </div>

      <div className="task-actions">
        <select 
          value={task.status}
          onChange={(e) => onStatusChange(task.id, e.target.value as Task['status'])}
          className="status-select"
        >
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="waiting_for_parts">Waiting for Parts</option>
          <option value="completed">Completed</option>
        </select>

        <div className="action-buttons">
          <button 
            className="btn-secondary"
            onClick={() => onViewDetails(task.id)}
          >
            View Details
          </button>
          <button 
            className="btn-primary"
            onClick={() => onEdit(task.id)}
          >
            Edit
          </button>
        </div>
      </div>
    </div>
  );
};

export default TaskCard; 