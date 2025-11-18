import express from 'express';
import { ierController } from '../controllers/ierController';
import { validateToken } from '../middleware/auth';

const router = express.Router();

// Protected routes - require authentication
router.use(validateToken);

// Create a new IER
router.post('/', ierController.createIER);

// Get all IERs
router.get('/', ierController.getAllIERs);

// Get a specific IER
router.get('/:id', ierController.getIER);

// Update an IER
router.put('/:id', ierController.updateIER);

export default router; 