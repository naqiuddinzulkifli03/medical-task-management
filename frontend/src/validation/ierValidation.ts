import * as yup from 'yup';

export const ierValidationSchema = yup.object().shape({
  requestId: yup.string().required('Request ID is required'),
  inspectionDate: yup.string().required('Inspection date is required'),
  technician: yup.string().required('Technician name is required'),
  
  visualInspection: yup.object().shape({
    externalCondition: yup.string().required('External condition assessment is required'),
    missingParts: yup.string(),
    visibleDamage: yup.string().required('Visible damage assessment is required'),
    cleanlinessLevel: yup.string()
      .oneOf(['clean', 'moderate', 'dirty'], 'Invalid cleanliness level')
      .required('Cleanliness level is required'),
    notes: yup.string()
  }),

  functionalTesting: yup.object().shape({
    powerTest: yup.boolean(),
    displayTest: yup.boolean(),
    controlsTest: yup.boolean(),
    calibrationTest: yup.boolean(),
    safetyTest: yup.boolean(),
    testNotes: yup.string().required('Test notes are required')
  }),

  diagnosisDetails: yup.string()
    .required('Diagnosis details are required')
    .min(10, 'Diagnosis details must be at least 10 characters'),

  requiredParts: yup.array().of(
    yup.object().shape({
      id: yup.string(),
      partName: yup.string().required('Part name is required'),
      partNumber: yup.string().required('Part number is required'),
      quantity: yup.number()
        .required('Quantity is required')
        .min(1, 'Quantity must be at least 1'),
      estimatedCost: yup.number()
        .required('Estimated cost is required')
        .min(0, 'Cost cannot be negative')
    })
  ),

  estimatedRepairTime: yup.object().shape({
    duration: yup.number()
      .required('Duration is required')
      .min(1, 'Duration must be at least 1'),
    unit: yup.string()
      .oneOf(['hours', 'days'], 'Invalid time unit')
      .required('Time unit is required')
  }),

  recommendedAction: yup.string()
    .oneOf(['repair', 'replace', 'further_inspection'], 'Invalid recommended action')
    .required('Recommended action is required'),

  repairPriority: yup.string()
    .oneOf(['low', 'medium', 'high', 'critical'], 'Invalid repair priority')
    .required('Repair priority is required'),

  estimatedTotalCost: yup.number()
    .required('Total cost is required')
    .min(0, 'Total cost cannot be negative'),

  additionalNotes: yup.string()
});

export type ValidationErrors = {
  [key: string]: string | ValidationErrors | Array<ValidationErrors>;
};

export const validateIERData = async (data: any) => {
  try {
    await ierValidationSchema.validate(data, { abortEarly: false });
    return { isValid: true, errors: null };
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      const errors: ValidationErrors = {};
      error.inner.forEach((err) => {
        if (err.path) {
          const path = err.path.split('.');
          let current = errors;
          path.forEach((key, index) => {
            if (index === path.length - 1) {
              current[key] = err.message;
            } else {
              current[key] = current[key] || {};
              current = current[key] as ValidationErrors;
            }
          });
        }
      });
      return { isValid: false, errors };
    }
    throw error;
  }
}; 