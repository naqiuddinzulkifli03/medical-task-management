import express from 'express';
import { seedMinimal } from '../controllers/devSeedController';

const router = express.Router();

// Dev-only seeding route; gated inside controller by environment
router.post('/seed/minimal', seedMinimal);

export default router;