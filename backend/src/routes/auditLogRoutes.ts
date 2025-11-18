import express from 'express';
import { getAuditLogs } from '../controllers/auditLogController';
import { validateToken, requireRole } from '../middleware/auth';

const router = express.Router();

// Ensure authentication for all audit log routes
router.use(validateToken);

// Restrict viewing audit logs to admins by default
router.get('/', requireRole(['admin', 'manager', 'staff']), getAuditLogs);

export default router;