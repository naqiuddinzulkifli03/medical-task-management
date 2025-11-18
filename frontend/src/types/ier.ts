export interface IERData {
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
    id: string;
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
} 