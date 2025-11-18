import express from 'express';
import { requireRole } from '../middleware/rbac';
import { validateToken } from '../middleware/auth';
import { UserRole } from '../models/User';
import { getUpcomingMaintenance, scheduleMaintenance, completeMaintenance, getAllMaintenanceSchedules, cancelMaintenanceSchedule } from '../controllers/maintenanceController';

const router = express.Router();

// Ensure requests are authenticated so req.user is populated
router.use(validateToken);

// Get all maintenance schedules
router.get('/schedules', requireRole([UserRole.ADMIN, UserRole.TECHNICIAN, UserRole.MANAGER]), getAllMaintenanceSchedules);

// Get upcoming maintenance
router.get('/upcoming', requireRole([UserRole.ADMIN, UserRole.TECHNICIAN, UserRole.MANAGER]), getUpcomingMaintenance);

// Schedule maintenance
router.post('/schedule', requireRole([UserRole.ADMIN, UserRole.TECHNICIAN]), scheduleMaintenance);

// Cancel scheduled maintenance
router.delete('/schedule/:equipmentId', requireRole([UserRole.ADMIN, UserRole.TECHNICIAN]), cancelMaintenanceSchedule);

// Complete maintenance
router.post('/complete', requireRole([UserRole.ADMIN, UserRole.TECHNICIAN]), completeMaintenance);

export default router;