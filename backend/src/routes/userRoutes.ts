import express from 'express';
import {
  register,
  login,
  googleLogin,
  logout,
  setup2FA,
  verify2FA,
  disable2FA,
  getProfile,
  updateProfile,
  changePassword,
  getUsers,
  updateUserRole,
  toggleUserStatus,
  devResetUser,
  setupEmail2FA,
  verifyEmail2FASetup,
  verifyEmail2FALogin
} from '../controllers/userController';
import { validateToken, refreshToken } from '../middleware/auth';
import { hasPermission, requireRole, requireAdmin } from '../middleware/rbac';
import { UserRole } from '../models/User';

const router = express.Router();

// Public routes (no authentication required)
router.post('/register', register);
router.post('/login', login);
router.post('/google-login', googleLogin);
router.post('/refresh-token', refreshToken);

// Public: email 2FA verification links
router.get('/2fa/email/verify-setup', verifyEmail2FASetup);
router.get('/2fa/email/verify-login', verifyEmail2FALogin);

// Dev-only troubleshooting route (public, only enabled outside production)
const enableDevRoutes = process.env.ENABLE_DEV_ROUTES === 'true';
if (process.env.NODE_ENV !== 'production' && enableDevRoutes) {
  router.post('/dev/reset', devResetUser);
}

// Protected routes (authentication required)
router.use(validateToken);

// User profile routes
router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.post('/logout', logout);
router.post('/change-password', changePassword);

// Two-factor authentication routes
router.post('/2fa/setup', setup2FA);
router.post('/2fa/verify', verify2FA);
router.post('/2fa/disable', disable2FA);
router.post('/2fa/email/setup', setupEmail2FA);

// Admin routes for user management
router.get('/', 
  requireAdmin,
  hasPermission('users:read'),
  getUsers
);

router.patch('/:id/role', 
  requireAdmin,
  hasPermission('users:manage_roles'),
  updateUserRole
);

router.patch('/:id/status', 
  requireAdmin,
  hasPermission('users:update'),
  toggleUserStatus
);

export default router;