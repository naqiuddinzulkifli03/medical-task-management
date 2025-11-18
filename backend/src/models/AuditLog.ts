import mongoose from 'mongoose';

export enum ActionType {
  CREATE = 'create',
  READ = 'read',
  UPDATE = 'update',
  DELETE = 'delete',
  LOGIN = 'login',
  LOGOUT = 'logout',
  FAILED_LOGIN = 'failed_login',
  PASSWORD_CHANGE = 'password_change',
  ROLE_CHANGE = 'role_change',
  TASK_ASSIGN = 'task_assign',
  TASK_COMPLETE = 'task_complete',
  EQUIPMENT_STATUS_CHANGE = 'equipment_status_change',
  REPORT_GENERATE = 'report_generate',
  REPORT_APPROVE = 'report_approve',
  EXPORT = 'export',
  IMPORT = 'import',
  BACKUP = 'backup',
  RESTORE = 'restore',
  SYSTEM_CONFIG = 'system_config',
  USER_LOGIN = 'user_login',
  USER_LOGOUT = 'user_logout',
  API_ACCESS = 'api_access'
}

const auditLogSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: function(this: any) { return this.entityType !== 'Authentication'; }
  },
  action: {
    type: String,
    enum: Object.values(ActionType),
    required: true
  },
  entityType: {
    type: String,
    required: true,
    enum: ['User', 'Equipment', 'Task', 'Report', 'RepairTicket', 'RepairRequest', 'System', 'Authentication', 'Inventory']
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: function(this: any) { return this.entityType !== 'Authentication' && this.action !== 'read'; }
  },
  description: {
    type: String,
    required: true
  },
  ipAddress: {
    type: String,
    required: true
  },
  userAgent: {
    type: String,
    required: true
  },
  changes: {
    before: mongoose.Schema.Types.Mixed,
    after: mongoose.Schema.Types.Mixed
  },
  status: {
    type: String,
    enum: ['success', 'failure', 'warning'],
    required: true
  },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'low'
  },
  sessionId: {
    type: String,
    default: null
  },
  requestId: {
    type: String,
    default: null
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  location: {
    country: String,
    region: String,
    city: String
  },
  deviceInfo: {
    browser: String,
    os: String,
    device: String
  }
}, {
  timestamps: true
});

// Add indexes for quick querying
auditLogSchema.index({ user: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export default AuditLog;