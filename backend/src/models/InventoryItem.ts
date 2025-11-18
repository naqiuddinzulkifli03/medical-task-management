import mongoose from 'mongoose';

export enum InventoryStatus {
  AVAILABLE = 'available',
  IN_USE = 'in_use',
  MAINTENANCE = 'maintenance',
  IER_QUOTATION = 'IER (Quotation)',
  WAITING_CONFIRMATION = 'Waiting For Confirmation',
  PROCEED_REPAIR = 'Proceed With Repair',
  QUALITY_CHECK_QC = 'Quality Check (QC)',
  RETURN_WITH_REPAIR = 'Return With Repair',
  FER = 'FER'
}

const inventoryItemSchema = new mongoose.Schema({
  code: { // human-friendly ID like INV001
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    required: true,
    trim: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },
  // New fields per requirements
  serialNumber: {
    type: String,
    required: false,
    trim: true
  },
  pic: {
    type: String,
    required: false,
    trim: true
  },
  manufacturer: {
    type: String,
    required: false,
    trim: true
  },
  accessories: {
    type: [String],
    required: false,
    default: []
  },
  status: {
    type: String,
    enum: Object.values(InventoryStatus),
    default: InventoryStatus.AVAILABLE
  },
  lastChecked: {
    type: Date,
    default: Date.now
  },
  // Link to the canonical Equipment record to enforce inventory = equipment
  linkedEquipmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Equipment',
    required: false
  }
}, {
  timestamps: true
});

inventoryItemSchema.index({ code: 1 });

const InventoryItem = mongoose.model('InventoryItem', inventoryItemSchema);
export default InventoryItem;
export type InventoryItemDocument = mongoose.Document & {
  code: string;
  name: string;
  category: string;
  quantity: number;
  status: InventoryStatus;
  lastChecked: Date;
  linkedEquipmentId?: mongoose.Types.ObjectId;
  serialNumber?: string;
  pic?: string;
  manufacturer?: string;
  accessories?: string[];
};