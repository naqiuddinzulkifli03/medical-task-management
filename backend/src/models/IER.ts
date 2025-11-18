import mongoose, { Document, Schema } from 'mongoose';

export interface IER extends Document {
  requestId: string;
  inspectionDate: string;
  technician: string;
  visualInspection: {
    externalCondition: string;
    missingParts: string;
    visibleDamage: string;
    cleanlinessLevel: 'clean' | 'moderate' | 'dirty';
    notes: string;
  };
  functionalTesting: {
    powerTest: boolean;
    displayTest: boolean;
    controlsTest: boolean;
    calibrationTest: boolean;
    safetyTest: boolean;
    testNotes: string;
  };
  diagnosisDetails: string;
  requiredParts: Array<{
    partName: string;
    partNumber: string;
    quantity: number;
    estimatedCost: number;
  }>;
  estimatedRepairTime: {
    duration: number;
    unit: 'hours' | 'days';
  };
  recommendedAction: 'repair' | 'replace' | 'further_inspection';
  repairPriority: 'low' | 'medium' | 'high' | 'critical';
  estimatedTotalCost: number;
  additionalNotes: string;
  createdAt: Date;
  updatedAt: Date;
}

const IERSchema = new Schema({
  requestId: { type: String, required: true, unique: true },
  inspectionDate: { type: String, required: true },
  technician: { type: String, required: true },
  visualInspection: {
    externalCondition: { type: String, required: true },
    missingParts: { type: String },
    visibleDamage: { type: String, required: true },
    cleanlinessLevel: { 
      type: String, 
      enum: ['clean', 'moderate', 'dirty'],
      required: true 
    },
    notes: { type: String }
  },
  functionalTesting: {
    powerTest: { type: Boolean, default: false },
    displayTest: { type: Boolean, default: false },
    controlsTest: { type: Boolean, default: false },
    calibrationTest: { type: Boolean, default: false },
    safetyTest: { type: Boolean, default: false },
    testNotes: { type: String, required: true }
  },
  diagnosisDetails: { type: String, required: true },
  requiredParts: [{
    partName: { type: String, required: true },
    partNumber: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    estimatedCost: { type: Number, required: true, min: 0 }
  }],
  estimatedRepairTime: {
    duration: { type: Number, required: true, min: 1 },
    unit: { 
      type: String,
      enum: ['hours', 'days'],
      required: true
    }
  },
  recommendedAction: { 
    type: String,
    enum: ['repair', 'replace', 'further_inspection'],
    required: true
  },
  repairPriority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    required: true
  },
  estimatedTotalCost: { type: Number, required: true, min: 0 },
  additionalNotes: { type: String }
}, {
  timestamps: true
});

export default mongoose.model<IER>('IER', IERSchema); 