import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

interface ProtectedRouteProps {
  roles?: Array<'admin' | 'technician' | 'staff' | 'manager'>;
  redirectTo?: string;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ roles, redirectTo = '/login' }) => {
  const { user, token, loading, hasRole } = useAuth();

  // During initial auth check
  if (loading) return <div>Loading...</div>;

  // If a token exists but user hasn't propagated yet, wait instead of redirecting
  if (!user && token) return <div>Loading...</div>;

  // No auth state at all, redirect to login
  if (!user) return <Navigate to={redirectTo} replace />;

  // Enforce role-based access when user is available
  if (roles && !hasRole(roles)) return <Navigate to="/" replace />;

  return <Outlet />;
};

export default ProtectedRoute;