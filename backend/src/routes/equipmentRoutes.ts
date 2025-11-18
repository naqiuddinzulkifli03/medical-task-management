import express from 'express';
import { validateToken, requireRole } from '../middleware/auth';
import { listEquipment, getEquipment, createEquipment, updateEquipment, deleteEquipment, getManufacturers, searchEquipment } from '../controllers/equipmentController';

const router = express.Router();

router.use(validateToken);

// Basic equipment CRUD and helpers
router.get('/', requireRole(['admin', 'technician', 'manager', 'staff']), listEquipment);
router.get('/:id', requireRole(['admin', 'technician', 'manager', 'staff']), getEquipment);
router.post('/', requireRole(['admin', 'technician']), createEquipment);
router.put('/:id', requireRole(['admin', 'technician']), updateEquipment);
router.delete('/:id', requireRole(['admin']), deleteEquipment);

// Metadata endpoints used by frontend
router.get('/manufacturers', requireRole(['admin', 'technician', 'manager', 'staff']), getManufacturers);
router.get('/search', requireRole(['admin', 'technician', 'manager', 'staff']), searchEquipment);

export default router;