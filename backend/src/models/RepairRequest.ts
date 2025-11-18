import mongoose from 'mongoose';
import crypto from 'crypto';

export enum UrgencyLevel {
  NORMAL = 'normal',
  URGENT = 'urgent',
  CRITICAL = 'critical'
}

export enum RequestStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  IN_PROGRESS = 'in_progress',
  AWAITING_PARTS = 'awaiting_parts',
  COMPLETED = 'completed',
  CLOSED = 'closed'
}

const repairRequestSchema = new mongoose.Schema({
  // Optional explicit queue ordering for admin-controlled prioritization
  queueOrder: {
    type: Number,
    required: false,
    default: null
  },
  // NEW: origin of the progress item
  origin: {
    type: String,
    enum: ['repair_request', 'inventory'],
    default: 'repair_request'
  },
  // NEW: optional link to inventory item when originating from inventory
  inventoryItemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'InventoryItem',
    required: false
  },
  hospitalName: {
    type: String,
    required: [true, 'Hospital name is required'],
    trim: true
  },
  departmentName: {
    type: String,
    required: [true, 'Department name is required'],
    trim: true
  },
  contactPerson: {
    type: String,
    required: [true, 'Contact person is required'],
    trim: true
  },
  contactNumber: {
    type: String,
    required: [true, 'Contact number is required'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    trim: true,
    lowercase: true,
    match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email']
  },
  equipmentType: {
    type: String,
    required: [true, 'Equipment type is required'],
    enum: ['endoscopy', 'xray', 'mri', 'ct', 'ultrasound']
  },
  modelNumber: {
    type: String,
    required: [true, 'Model number is required'],
    trim: true
  },
  serialNumber: {
    type: String,
    required: [true, 'Serial number is required'],
    trim: true
  },
  problemDescription: {
    type: String,
    required: [true, 'Problem description is required'],
    trim: true
  },
  urgencyLevel: {
    type: String,
    enum: Object.values(UrgencyLevel),
    default: UrgencyLevel.NORMAL
  },
  status: {
    type: String,
    enum: Object.values(RequestStatus),
    default: RequestStatus.PENDING
  },
  submissionDate: {
    type: Date,
    default: Date.now
  },
  // NEW: unique human-friendly ID for tracking
  requestId: {
    type: String,
    unique: true,
    default: () => {
      const timestamp = Date.now().toString(36);
      const randomPart = crypto.randomBytes(4).toString('hex');
      return `REQ-${timestamp}-${randomPart.toUpperCase()}`;
    }
  },
  incidentDate: Date,
  reportedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  // Restore assigned technician reference
  assignedTechnician: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  adminReviewNotes: {
    type: String,
    required: false
  },
  initialReport: {
    type: String,
    required: false
  },
  finalReport: {
    type: String,
    required: false
  },
  // New: URL to an uploaded PDF report (admin-uploaded)
  reportPdfUrl: {
    type: String,
    required: false
  },
  // New: IER document URL and flag (admin-uploaded initial evaluation)
  ierUploaded: {
    type: Boolean,
    default: false
  },
  ierDocumentUrl: {
    type: String,
    required: false
  },
  linkedTicket: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'RepairTicket',
    required: false
  },
  statusHistory: [{
    status: {
      type: String,
      required: true
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    notes: String
  }]
}, {
  timestamps: true
});

// Indexes
// Ensure fast sorting when explicitly ordering the queue
repairRequestSchema.index({ queueOrder: 1, updatedAt: -1 });
repairRequestSchema.index({ 
  hospitalName: 1,
  departmentName: 1,
  submissionDate: 1 
});
repairRequestSchema.index({ status: 1, updatedAt: -1 });
repairRequestSchema.index({ reportedBy: 1, updatedAt: -1 });
repairRequestSchema.index({ email: 1, updatedAt: -1 });
repairRequestSchema.index({ updatedAt: -1 });
// NEW: origin index for filtering
repairRequestSchema.index({ origin: 1, updatedAt: -1 });

// Add text index for searching with weights
repairRequestSchema.index({
  hospitalName: 'text',
  departmentName: 'text',
  problemDescription: 'text',
  equipmentType: 'text'
}, {
  weights: {
    hospitalName: 2,
    departmentName: 2,
    problemDescription: 1,
    equipmentType: 1
  },
  name: "repair_request_text_index"
});

const RepairRequest = mongoose.model('RepairRequest', repairRequestSchema);

export default RepairRequest;