import mongoose from 'mongoose';

export enum TicketStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  WAITING_FOR_PARTS = 'waiting_for_parts',
  WAITING_FOR_APPROVAL = 'waiting_for_approval',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

export enum TicketPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

const repairTicketSchema = new mongoose.Schema({
  equipment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Equipment',
    required: true
  },
  reportedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  status: {
    type: String,
    enum: Object.values(TicketStatus),
    default: TicketStatus.PENDING
  },
  priority: {
    type: String,
    enum: Object.values(TicketPriority),
    required: true
  },
  description: {
    type: String,
    required: true
  },
  issueType: {
    type: String,
    required: true
  },
  initialEvaluation: {
    date: Date,
    findings: String,
    recommendedAction: String,
    estimatedCost: Number,
    evaluatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  finalEvaluation: {
    date: Date,
    resolution: String,
    actualCost: Number,
    partsReplaced: [{
      name: String,
      cost: Number,
      quantity: Number
    }],
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  quotation: {
    quotationNumber: String,
    items: [{
      description: String,
      quantity: Number,
      unitPrice: Number,
      totalPrice: Number
    }],
    totalAmount: Number,
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending'
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    approvalDate: Date
  },
  attachments: [{
    name: String,
    url: String,
    type: String,
    uploadDate: {
      type: Date,
      default: Date.now
    }
  }],
  timeline: [{
    status: String,
    date: {
      type: Date,
      default: Date.now
    },
    comment: String,
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }]
}, {
  timestamps: true
});

// Add text index for search functionality
repairTicketSchema.index({
  'quotation.quotationNumber': 'text',
  description: 'text',
  issueType: 'text'
});

const RepairTicket = mongoose.model('RepairTicket', repairTicketSchema);

export default RepairTicket; 