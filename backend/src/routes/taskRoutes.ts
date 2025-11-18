import express from 'express';
import {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  assignTask,
  addTaskNote,
  getTaskStatistics,
  deleteTask
} from '../controllers/taskController';
import { validateToken } from '../middleware/auth';
import { hasPermission, requireRole } from '../middleware/rbac';
import { UserRole } from '../models/User';

const router = express.Router();

// Apply authentication to all routes
router.use(validateToken);

// Create a new task
router.post('/', 
  hasPermission('tasks:create'),
  createTask
);

// Get all tasks with filtering and pagination
router.get('/', 
  hasPermission('tasks:read'),
  getTasks
);

// Get task statistics
router.get('/statistics', 
  hasPermission('tasks:read'),
  getTaskStatistics
);

// Get task by ID
router.get('/:id', 
  hasPermission('tasks:read'),
  getTaskById
);

// Update task
router.put('/:id', 
  hasPermission('tasks:update'),
  updateTask
);

// Assign task to user
router.patch('/:id/assign', 
  hasPermission('tasks:assign'),
  assignTask
);

// Add note to task
router.post('/:id/notes', 
  hasPermission('tasks:update'),
  addTaskNote
);

// Delete task (admin/manager only)
router.delete('/:id', 
  requireRole([UserRole.ADMIN, UserRole.MANAGER]),
  hasPermission('tasks:delete'),
  deleteTask
);

export default router;