import { api } from './apiClient';

export type Role = 'admin' | 'technician' | 'staff' | 'manager';

export interface UserProfile {
  _id: string;
  username: string;
  email: string;
  role: Role;
  isActive: boolean;
  lastLogin?: string;
  twoFactorEnabled?: boolean;
}

export interface LoginResponse {
  message: string;
  token: string;
  user: UserProfile;
  requiresTwoFactor?: boolean;
  method?: 'email' | 'totp';
}

export async function login(email: string, password: string, twoFactorToken?: string): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>('/users/login', { email, password, twoFactorToken });
  return data;
}

export async function googleLogin(idToken: string, twoFactorToken?: string): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>('/users/google-login', { idToken, twoFactorToken });
  return data;
}

export async function register(username: string, email: string, password: string): Promise<LoginResponse> {
  const { data } = await api.post<LoginResponse>('/users/register', { username, email, password });
  return data;
}

export async function fetchProfile(token: string): Promise<UserProfile> {
  const { data } = await api.get<UserProfile>('/users/profile', {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined
  });
  return data;
}

export async function updateProfile(payload: { username?: string; email?: string }): Promise<{ message: string; user: UserProfile }> {
  const { data } = await api.put<{ message: string; user: UserProfile }>('/users/profile', payload);
  return data;
}

export function storeToken(token: string) {
  localStorage.setItem('token', token);
}

export function getToken() {
  return localStorage.getItem('token');
}

export function clearToken() {
  localStorage.removeItem('token');
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>('/users/change-password', { currentPassword, newPassword });
  return data;
}

export async function setup2FA(): Promise<{ secret: string; qrCode: string; manualEntryKey: string }> {
  const { data } = await api.post<{ secret: string; qrCode: string; manualEntryKey: string }>('/users/2fa/setup', {});
  return data;
}

export async function verify2FA(token: string): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>('/users/2fa/verify', { token });
  return data;
}

export async function disable2FA(password: string): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>('/users/2fa/disable', { password });
  return data;
}

// Email-based 2FA
export async function setupEmail2FA(): Promise<{ message: string }> {
  const { data } = await api.post<{ message: string }>('/users/2fa/email/setup', {});
  return data;
}

export async function verifyEmail2FASetup(token: string): Promise<{ message: string }> {
  const { data } = await api.get<{ message: string }>(`/users/2fa/email/verify-setup`, { params: { token } });
  return data;
}

export async function verifyEmail2FALogin(token: string): Promise<LoginResponse> {
  const { data } = await api.get<LoginResponse>(`/users/2fa/email/verify-login`, { params: { token } });
  return data;
}