import express from 'express';
import { getDashboardAnalytics, getMaintenanceForecast, getRepairEfficiencyMetrics } from '../controllers/analyticsController';
import { validateToken, requireRole } from '../middleware/auth';

const router = express.Router();

// Apply authentication middleware to all routes
router.use(validateToken);

// Dashboard analytics routes
router.get('/dashboard', getDashboardAnalytics);
router.get('/maintenance-forecast', getMaintenanceForecast);
router.get('/repair-efficiency', requireRole(['admin', 'technician']), getRepairEfficiencyMetrics);

export default router;