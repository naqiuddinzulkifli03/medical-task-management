import mongoose from 'mongoose';

export enum EquipmentStatus {
  OPERATIONAL = 'operational',
  UNDER_MAINTENANCE = 'under_maintenance',
  NEEDS_REPAIR = 'needs_repair',
  OUT_OF_SERVICE = 'out_of_service'
}

const equipmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  serialNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  model: {
    type: String,
    required: true,
    trim: true
  },
  manufacturer: {
    type: String,
    required: true,
    trim: true
  },
  department: {
    type: String,
    required: true
  },
  purchaseDate: {
    type: Date,
    required: true
  },
  lastMaintenanceDate: {
    type: Date,
    default: null
  },
  nextMaintenanceDate: {
    type: Date,
    default: null
  },
  maintenanceNotes: {
    type: String,
    default: ''
  },
  // Optional maintenance frequency in months
  maintenanceFrequency: {
    type: Number,
    default: 6
  },
  status: {
    type: String,
    enum: Object.values(EquipmentStatus),
    default: EquipmentStatus.OPERATIONAL
  },
  location: {
    type: String,
    required: true
  },
  specifications: {
    type: Map,
    of: String
  },
  maintenanceHistory: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MaintenanceRecord'
  }],
  documents: [{
    type: {
      type: String,
      enum: ['manual', 'warranty', 'certificate', 'other'],
      required: true
    },
    url: {
      type: String,
      required: true
    },
    name: {
      type: String,
      required: true
    },
    uploadDate: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true
});

// Add text index for search functionality
equipmentSchema.index({
  name: 'text',
  serialNumber: 'text',
  model: 'text',
  manufacturer: 'text'
});

const Equipment = mongoose.model('Equipment', equipmentSchema);

export default Equipment;