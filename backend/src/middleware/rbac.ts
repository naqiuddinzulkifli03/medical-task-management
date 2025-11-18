import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { UserRole } from '../models/User';
import AuditLog, { ActionType } from '../models/AuditLog';

// Define permissions for each role
const rolePermissions = {
  [UserRole.ADMIN]: [
    // User management
    'users:create',
    'users:read',
    'users:update',
    'users:delete',
    'users:manage_roles',
    
    // Equipment management
    'equipment:create',
    'equipment:read',
    'equipment:update',
    'equipment:delete',
    'equipment:manage',
    
    // Task management
    'tasks:create',
    'tasks:read',
    'tasks:update',
    'tasks:delete',
    'tasks:assign',
    'tasks:manage',
    
    // Report management
    'reports:create',
    'reports:read',
    'reports:update',
    'reports:delete',
    'reports:approve',
    'reports:manage',
    
    // System management
    'system:configure',
    'system:backup',
    'system:restore',
    'audit:read',
    'analytics:read'
  ],
  
  [UserRole.MANAGER]: [
    // User management (limited)
    'users:read',
    'users:update_profile',
    
    // Equipment management
    'equipment:create',
    'equipment:read',
    'equipment:update',
    'equipment:manage',
    
    // Task management
    'tasks:create',
    'tasks:read',
    'tasks:update',
    'tasks:assign',
    'tasks:manage',
    
    // Report management
    'reports:create',
    'reports:read',
    'reports:update',
    'reports:approve',
    
    // Analytics
    'analytics:read'
  ],
  
  [UserRole.TECHNICIAN]: [
    // User management (own profile only)
    'users:read_own',
    'users:update_profile',
    
    // Equipment management
    'equipment:read',
    'equipment:update',
    
    // Task management
    'tasks:read',
    'tasks:update',
    'tasks:create_maintenance',
    
    // Report management
    'reports:create',
    'reports:read_own'
  ],
  
  [UserRole.STAFF]: [
    // User management (own profile only)
    'users:read_own',
    'users:update_profile',
    
    // Equipment management (read only)
    'equipment:read',
    
    // Task management (limited)
    'tasks:read',
    'tasks:create_request',
    
    // Report management (read only)
    'reports:read_public'
  ]
};

// Resource ownership checks
// Allow string indexing so we can safely check by dynamic permission keys
const resourceOwnershipChecks: Record<string, (req: Request) => boolean | Promise<boolean>> = {
  'users:read_own': (req: Request) => {
    return req.params.id === req.user.id || req.user.id === req.params.userId;
  },
  
  'reports:read_own': async (req: Request) => {
    // This would check if the user created the report
    // Implementation would depend on the specific route and resource
    return true; // Placeholder
  },
  
  'tasks:update_own': async (req: Request) => {
    // This would check if the user is assigned to the task
    // Implementation would depend on the specific route and resource
    return true; // Placeholder
  }
};

// Check if user has permission
export const hasPermission = (permission: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const userRole = req.user.role;
      const userPermissions = rolePermissions[userRole] || [];

      // Check if user has the required permission
      if (!userPermissions.includes(permission)) {
        // Log unauthorized access attempt
        await AuditLog.create({
          user: new mongoose.Types.ObjectId(String(req.user.id)),
          action: ActionType.API_ACCESS,
          entityType: 'System',
          description: `Unauthorized access attempt to ${permission}`,
          ipAddress: req.ip,
          userAgent: req.get('User-Agent') || '',
          status: 'failure',
          severity: 'medium'
        });

        return res.status(403).json({ 
          message: 'Insufficient permissions',
          required: permission,
          userRole
        });
      }

      // Check resource ownership for specific permissions
      if (resourceOwnershipChecks[permission]) {
        const hasOwnership = await resourceOwnershipChecks[permission](req);
        if (!hasOwnership) {
          await AuditLog.create({
            user: new mongoose.Types.ObjectId(String(req.user.id)),
            action: ActionType.API_ACCESS,
            entityType: 'System',
            description: `Access denied - resource ownership check failed for ${permission}`,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent') || '',
            status: 'failure',
            severity: 'medium'
          });

          return res.status(403).json({ 
            message: 'Access denied - insufficient ownership rights' 
          });
        }
      }

      next();
    } catch (error) {
      console.error('RBAC permission check error:', error);
      res.status(500).json({ message: 'Error checking permissions' });
    }
  };
};

// Check if user has any of the specified permissions
export const hasAnyPermission = (permissions: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const userRole = req.user.role;
      const userPermissions = rolePermissions[userRole] || [];

      // Check if user has any of the required permissions
      const hasAnyPerm = permissions.some(permission => 
        userPermissions.includes(permission)
      );

      if (!hasAnyPerm) {
        await AuditLog.create({
          user: new mongoose.Types.ObjectId(String(req.user.id)),
          action: ActionType.API_ACCESS,
          entityType: 'System',
          description: `Unauthorized access attempt - requires any of: ${permissions.join(', ')}`,
          ipAddress: req.ip,
          userAgent: req.get('User-Agent') || '',
          status: 'failure',
          severity: 'medium'
        });

        return res.status(403).json({ 
          message: 'Insufficient permissions',
          required: permissions,
          userRole
        });
      }

      next();
    } catch (error) {
      console.error('RBAC permission check error:', error);
      res.status(500).json({ message: 'Error checking permissions' });
    }
  };
};

// Check if user has all of the specified permissions
export const hasAllPermissions = (permissions: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const userRole = req.user.role;
      const userPermissions = rolePermissions[userRole] || [];

      // Check if user has all of the required permissions
      const hasAllPerms = permissions.every(permission => 
        userPermissions.includes(permission)
      );

      if (!hasAllPerms) {
        const missingPermissions = permissions.filter(permission => 
          !userPermissions.includes(permission)
        );

        await AuditLog.create({
          user: new mongoose.Types.ObjectId(String(req.user.id)),
          action: ActionType.API_ACCESS,
          entityType: 'System',
          description: `Unauthorized access attempt - missing permissions: ${missingPermissions.join(', ')}`,
          ipAddress: req.ip,
          userAgent: req.get('User-Agent') || '',
          status: 'failure',
          severity: 'medium'
        });

        return res.status(403).json({ 
          message: 'Insufficient permissions',
          required: permissions,
          missing: missingPermissions,
          userRole
        });
      }

      next();
    } catch (error) {
      console.error('RBAC permission check error:', error);
      res.status(500).json({ message: 'Error checking permissions' });
    }
  };
};

// Role-based middleware (simpler role checking)
export const requireRole = (roles: UserRole | UserRole[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const allowedRoles = Array.isArray(roles) ? roles : [roles];
      
      if (!allowedRoles.includes(req.user.role)) {
        await AuditLog.create({
          user: new mongoose.Types.ObjectId(String(req.user.id)),
          action: ActionType.API_ACCESS,
          entityType: 'System',
          description: `Unauthorized access attempt - role ${req.user.role} not in allowed roles: ${allowedRoles.join(', ')}`,
          ipAddress: req.ip,
          userAgent: req.get('User-Agent') || '',
          status: 'failure',
          severity: 'medium'
        });

        return res.status(403).json({ 
          message: 'Insufficient role permissions',
          required: allowedRoles,
          userRole: req.user.role
        });
      }

      next();
    } catch (error) {
      console.error('Role check error:', error);
      res.status(500).json({ message: 'Error checking role permissions' });
    }
  };
};

// Admin only middleware
export const requireAdmin = requireRole(UserRole.ADMIN);

// Manager or Admin middleware
export const requireManagerOrAdmin = requireRole([UserRole.MANAGER, UserRole.ADMIN]);

// Get user permissions (utility function)
export const getUserPermissions = (role: UserRole): string[] => {
  return rolePermissions[role] || [];
};

// Check permission without middleware (utility function)
export const checkPermission = (userRole: UserRole, permission: string): boolean => {
  const userPermissions = rolePermissions[userRole] || [];
  return userPermissions.includes(permission);
};

// Middleware to add user permissions to request
export const addUserPermissions = (req: Request, res: Response, next: NextFunction) => {
  if (req.user) {
    req.user.permissions = getUserPermissions(req.user.role);
  }
  next();
};