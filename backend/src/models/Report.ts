import mongoose from 'mongoose';

export enum ReportType {
  INITIAL = 'initial',
  PROGRESS = 'progress',
  FINAL = 'final',
  INCIDENT = 'incident',
  MAINTENANCE_SUMMARY = 'maintenance_summary',
  EQUIPMENT_STATUS = 'equipment_status',
  PERFORMANCE_METRICS = 'performance_metrics',
  COST_ANALYSIS = 'cost_analysis',
  MAINTENANCE = 'maintenance',
  EQUIPMENT = 'equipment',
  PERFORMANCE = 'performance',
  COMPLIANCE = 'compliance',
  FINANCIAL = 'financial'
}

export enum ReportStatus {
  DRAFT = 'draft',
  PENDING_REVIEW = 'pending_review',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  PUBLISHED = 'published'
}

const reportSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    enum: Object.values(ReportType),
    required: true
  },
  status: {
    type: String,
    enum: Object.values(ReportStatus),
    default: ReportStatus.DRAFT
  },
  content: {
    type: String,
    required: true
  },
  summary: {
    type: String,
    required: true
  },
  taskId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Task',
    default: null
  },
  equipmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Equipment',
    default: null
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reportPeriod: {
    startDate: {
      type: Date,
      default: null
    },
    endDate: {
      type: Date,
      default: null
    }
  },
  metrics: {
    totalTasks: {
      type: Number,
      default: 0
    },
    completedTasks: {
      type: Number,
      default: 0
    },
    pendingTasks: {
      type: Number,
      default: 0
    },
    averageCompletionTime: {
      type: Number, // in hours
      default: 0
    },
    totalCost: {
      type: Number,
      default: 0
    },
    equipmentUptime: {
      type: Number, // percentage
      default: 0
    }
  },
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
  tags: [{
    type: String,
    trim: true
  }],
  visibility: {
    type: String,
    enum: ['public', 'internal', 'restricted'],
    default: 'internal'
  },
  reviewComments: [{
    comment: {
      type: String,
      required: true
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    reviewedAt: {
      type: Date,
      default: Date.now
    }
  }],
  publishedAt: {
    type: Date,
    default: null
  },
  expiresAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Indexes for better query performance
reportSchema.index({ type: 1, status: 1 });
reportSchema.index({ createdBy: 1 });
reportSchema.index({ taskId: 1 });
reportSchema.index({ equipmentId: 1 });
reportSchema.index({ 'reportPeriod.startDate': 1, 'reportPeriod.endDate': 1 });
reportSchema.index({ tags: 1 });
reportSchema.index({ publishedAt: 1 });

// Text search index
reportSchema.index({
  title: 'text',
  content: 'text',
  summary: 'text',
  tags: 'text'
});

// Virtual for completion rate
reportSchema.virtual('completionRate').get(function() {
  const metrics = (this as any).metrics || {};
  const totalTasks = typeof metrics.totalTasks === 'number' ? metrics.totalTasks : 0;
  const completedTasks = typeof metrics.completedTasks === 'number' ? metrics.completedTasks : 0;
  if (totalTasks === 0) return 0;
  return (completedTasks / totalTasks) * 100;
});

// Pre-save middleware to set published date
reportSchema.pre('save', function(next) {
  if (this.status === ReportStatus.PUBLISHED && !this.publishedAt) {
    this.publishedAt = new Date();
  }
  next();
});

const Report = mongoose.model('Report', reportSchema);

export default Report;