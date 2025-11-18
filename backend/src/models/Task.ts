import mongoose from 'mongoose';

export enum TaskStatus {
  OPEN = 'open',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

export enum TaskPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export enum TaskType {
  REPAIR = 'repair',
  MAINTENANCE = 'maintenance',
  INSPECTION = 'inspection',
  CALIBRATION = 'calibration',
  INSTALLATION = 'installation',
  DECOMMISSION = 'decommission'
}

const taskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: Object.values(TaskType),
    required: true
  },
  status: {
    type: String,
    enum: Object.values(TaskStatus),
    default: TaskStatus.OPEN
  },
  priority: {
    type: String,
    enum: Object.values(TaskPriority),
    default: TaskPriority.MEDIUM
  },
  equipmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Equipment',
    required: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  estimatedDuration: {
    type: Number, // in hours
    default: null
  },
  actualDuration: {
    type: Number, // in hours
    default: null
  },
  scheduledDate: {
    type: Date,
    default: null
  },
  startDate: {
    type: Date,
    default: null
  },
  completionDate: {
    type: Date,
    default: null
  },
  dueDate: {
    type: Date,
    default: null
  },
  notes: [{
    content: {
      type: String,
      required: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  attachments: [{
    filename: {
      type: String,
      required: true
    },
    originalName: {
      type: String,
      required: true
    },
    mimeType: {
      type: String,
      required: true
    },
    size: {
      type: Number,
      required: true
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  partsUsed: [{
    partName: {
      type: String,
      required: true
    },
    partNumber: {
      type: String,
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    cost: {
      type: Number,
      required: true,
      min: 0
    }
  }],
  laborCost: {
    type: Number,
    default: 0,
    min: 0
  },
  totalCost: {
    type: Number,
    default: 0,
    min: 0
  }
}, {
  timestamps: true
});

// Indexes for better query performance
taskSchema.index({ equipmentId: 1, status: 1 });
taskSchema.index({ assignedTo: 1, status: 1 });
taskSchema.index({ createdBy: 1 });
taskSchema.index({ priority: 1, status: 1 });
taskSchema.index({ scheduledDate: 1 });
taskSchema.index({ dueDate: 1 });

// Virtual for overdue tasks
taskSchema.virtual('isOverdue').get(function() {
  return this.dueDate && this.dueDate < new Date() && this.status !== TaskStatus.COMPLETED;
});

// Pre-save middleware to calculate total cost
taskSchema.pre('save', function(next) {
  if (this.partsUsed && this.partsUsed.length > 0) {
    const partsCost = this.partsUsed.reduce((total, part) => total + (part.cost * part.quantity), 0);
    this.totalCost = partsCost + (this.laborCost || 0);
  } else {
    this.totalCost = this.laborCost || 0;
  }
  next();
});

const Task = mongoose.model('Task', taskSchema);

export default Task;