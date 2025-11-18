import express from 'express';
import { repairRequestController } from '../controllers/repairRequestController';
import { validateToken, requireRole } from '../middleware/auth';

const router = express.Router();

// Require authentication for all repair request routes
router.use(validateToken);

// Create a new repair request (staff or admin)
router.post('/', requireRole(['staff', 'admin']), repairRequestController.createRepairRequest);

// Get all repair requests (admin/technician/manager)
router.get('/', requireRole(['admin', 'technician', 'manager']), repairRequestController.getAllRepairRequests);

// Get pending repair requests (admin/technician/manager/staff)
router.get('/pending', requireRole(['admin', 'technician', 'manager', 'staff']), repairRequestController.getPendingRepairRequests);

// New: Get my repair requests (staff only)
router.get('/mine', requireRole(['staff']), repairRequestController.getMyRepairRequests);

// Get a specific repair request (any authenticated role)
router.get('/:id', repairRequestController.getRepairRequest);

// Update a repair request (admin/technician)
router.put('/:id', requireRole(['admin', 'technician']), repairRequestController.updateRepairRequest);

// Delete a repair request (admin only)
router.delete('/:id', requireRole(['admin']), repairRequestController.deleteRepairRequest);

// Administrator review (approve/reject) (admin only)
router.post('/:id/review', requireRole(['admin']), repairRequestController.reviewRequest);

// Technician update progress (admin/technician)
router.post('/:id/progress', requireRole(['admin', 'technician']), repairRequestController.updateTechnicianProgress);

// Generate final report (admin/technician)
router.post('/:id/final-report', requireRole(['admin', 'technician']), repairRequestController.generateFinalReport);

// New: Resubmit a rejected request (staff)
router.post('/:id/resubmit', requireRole(['staff']), repairRequestController.resubmitRequest);

// Admin-only: Upload a PDF to a repair request
router.post('/:id/upload-pdf', requireRole(['admin']), repairRequestController.uploadReportPdf);

// Delete a specific status history entry (admin/technician)
router.delete('/:id/status-history/:entryId', requireRole(['admin', 'technician']), repairRequestController.deleteStatusHistoryEntry);

// Admin-only: reorder the repair queue (explicit ordering)
router.post('/reorder', requireRole(['admin']), repairRequestController.reorderQueue);

// Dev-only: link ownership of existing requests to current user
const enableDevRoutes = process.env.ENABLE_DEV_ROUTES === 'true';
if (process.env.NODE_ENV !== 'production' && enableDevRoutes) {
  router.post('/dev/link-ownership', requireRole(['staff']), repairRequestController.devLinkOwnership);
}

export default router;