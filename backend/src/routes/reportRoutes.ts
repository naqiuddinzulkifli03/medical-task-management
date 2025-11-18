import express from 'express';
import {
  generateReport,
  getReports,
  getReportById,
  updateReport,
  approveReport,
  getReportStatistics,
  deleteReport
} from '../controllers/reportController';
import { validateToken } from '../middleware/auth';
import { hasPermission, requireRole } from '../middleware/rbac';
import { UserRole } from '../models/User';

const router = express.Router();

// Apply authentication to all routes
router.use(validateToken);

// Generate a new report
router.post('/generate', 
  hasPermission('reports:create'),
  generateReport
);

// Get all reports with filtering
router.get('/', 
  hasPermission('reports:read'),
  getReports
);

// Get report statistics
router.get('/statistics', 
  hasPermission('reports:read'),
  getReportStatistics
);

// Get report by ID
router.get('/:id', 
  hasPermission('reports:read'),
  getReportById
);

// Update report
router.put('/:id', 
  hasPermission('reports:update'),
  updateReport
);

// Approve report (manager/admin only)
router.patch('/:id/approve', 
  requireRole([UserRole.ADMIN, UserRole.MANAGER]),
  hasPermission('reports:approve'),
  approveReport
);

// Delete report (admin only)
router.delete('/:id', 
  requireRole(UserRole.ADMIN),
  hasPermission('reports:delete'),
  deleteReport
);

export default router;