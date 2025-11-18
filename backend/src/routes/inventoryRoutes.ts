import express from 'express';
import { validateToken, requireRole } from '../middleware/auth';
import { listInventory, getInventoryItem, createInventoryItem, updateInventoryItem, deleteInventoryItem } from '../controllers/inventoryController';

const router = express.Router();

router.use(validateToken);

router.get('/', requireRole(['admin', 'technician', 'manager', 'staff']), listInventory);
router.get('/:id', requireRole(['admin', 'technician', 'manager', 'staff']), getInventoryItem);
router.post('/', requireRole(['admin', 'technician']), createInventoryItem);
router.put('/:id', requireRole(['admin', 'technician']), updateInventoryItem);
router.delete('/:id', requireRole(['admin']), deleteInventoryItem);

export default router;