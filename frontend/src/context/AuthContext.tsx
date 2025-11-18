import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { login as apiLogin, googleLogin as apiGoogleLogin, storeToken, getToken, clearToken, fetchProfile, register as apiRegister } from '../services/authService';

type Role = 'admin' | 'technician' | 'staff' | 'manager';

interface User {
  _id: string;
  username: string;
  email: string;
  role: Role;
  isActive: boolean;
  lastLogin?: string;
  twoFactorEnabled?: boolean;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  requiresTwoFactor: boolean;
  login: (email: string, password: string, twoFactorToken?: string) => Promise<{ requiresTwoFactor?: boolean; method?: 'email' | 'totp'; user?: User } | void>;
  loginWithGoogle: (idToken: string, twoFactorToken?: string) => Promise<{ requiresTwoFactor?: boolean; method?: 'email' | 'totp'; user?: User } | void>;
  register: (username: string, email: string, password: string) => Promise<{ user?: User } | void>;
  logout: () => void;
  hasRole: (roles: Role | Role[]) => boolean;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);

  useEffect(() => {
    const existing = getToken();
    if (existing) {
      setToken(existing);
      fetchProfile(existing)
        .then((u) => setUser(u))
        .catch(() => clearToken())
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email: string, password: string, twoFactorToken?: string) => {
    const res = await apiLogin(email, password, twoFactorToken);
    if (res.requiresTwoFactor) {
      // Show TOTP input only when method is not email
      setRequiresTwoFactor(res.method !== 'email');
      return { requiresTwoFactor: true, method: res.method };
    }
    storeToken(res.token);
    setToken(res.token);
    setUser(res.user as User);
    setRequiresTwoFactor(false);
    return { user: res.user as User };
  };

  const loginWithGoogle = async (idToken: string, twoFactorToken?: string) => {
    const res = await apiGoogleLogin(idToken, twoFactorToken);
    if (res.requiresTwoFactor) {
      // Show TOTP input only when method is not email
      setRequiresTwoFactor(res.method !== 'email');
      return { requiresTwoFactor: true, method: res.method };
    }
    storeToken(res.token);
    setToken(res.token);
    setUser(res.user as User);
    setRequiresTwoFactor(false);
    return { user: res.user as User };
  };

  const register = async (username: string, email: string, password: string) => {
    const res = await apiRegister(username, email, password);
    storeToken(res.token);
    setToken(res.token);
    setUser(res.user as User);
    setRequiresTwoFactor(false);
    return { user: res.user as User };
  };

  const logout = () => {
    clearToken();
    setToken(null);
    setUser(null);
  };

  const hasRole = useCallback((roles: Role | Role[]) => {
    const allowed = Array.isArray(roles) ? roles : [roles];
    return user ? allowed.includes(user.role) : false;
  }, [user]);

  const refreshProfile = async () => {
    try {
      const existing = getToken();
      if (!existing) return;
      const u = await fetchProfile(existing);
      setUser(u as User);
    } catch (_) {
      // no-op
    }
  };

  const value = useMemo(() => ({ user, token, loading, requiresTwoFactor, login, loginWithGoogle, register, logout, hasRole, refreshProfile }), [user, token, loading, requiresTwoFactor, hasRole]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};