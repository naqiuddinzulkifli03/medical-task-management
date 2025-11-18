import React, { useEffect, useMemo, useState } from 'react';
import './AccountPage.css';
import { useAuth } from '../context/AuthContext';
import { fetchProfile, UserProfile } from '../services/authService';
import { updateProfile, changePassword, setup2FA, verify2FA, disable2FA, setupEmail2FA } from '../services/authService';
import { toast } from 'react-toastify';

const AccountPage: React.FC = () => {
  const { user, token, refreshProfile } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Editable fields
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');

  // Change password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  // 2FA
  const [twoFAEnabled, setTwoFAEnabled] = useState<boolean>(false);
  const [twoFASetupQR, setTwoFASetupQR] = useState<string | null>(null);
  const [twoFAToken, setTwoFAToken] = useState('');
  const [twoFABusy, setTwoFABusy] = useState(false);

  const roleLabel = useMemo(() => profile?.role || user?.role || 'staff', [profile, user]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        const p = await fetchProfile(token || '');
        if (!cancelled) {
          setProfile(p);
          setUsername(p.username);
          setEmail(p.email);
          setTwoFAEnabled(!!p.twoFactorEnabled);
        }
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Failed to load profile');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [token]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateProfile({ username, email });
      toast.success('Profile updated');
      // Refresh UI state
      await refreshProfile();
      const p = await fetchProfile(token || '');
      setProfile(p);
      setTwoFAEnabled(!!p.twoFactorEnabled);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update profile');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New password and confirm password do not match');
      return;
    }
    try {
      setPasswordBusy(true);
      await changePassword(currentPassword, newPassword);
      toast.success('Password changed');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to change password');
    } finally {
      setPasswordBusy(false);
    }
  };

  const start2FASetup = async () => {
    try {
      setTwoFABusy(true);
      const res = await setup2FA();
      setTwoFASetupQR(res.qrCode);
      toast.info('Scan QR code with authenticator app');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to start 2FA setup');
    } finally {
      setTwoFABusy(false);
    }
  };

  const startEmail2FASetup = async () => {
    try {
      setTwoFABusy(true);
      await setupEmail2FA();
      toast.info('Verification link sent to your email');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to start email 2FA setup');
    } finally {
      setTwoFABusy(false);
    }
  };

  const confirm2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setTwoFABusy(true);
      await verify2FA(twoFAToken);
      toast.success('Two-factor authentication enabled');
      setTwoFAEnabled(true);
      setTwoFASetupQR(null);
      setTwoFAToken('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to verify 2FA token');
    } finally {
      setTwoFABusy(false);
    }
  };

  const disableTwoFA = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setTwoFABusy(true);
      await disable2FA(currentPassword);
      toast.success('Two-factor authentication disabled');
      setTwoFAEnabled(false);
      setTwoFASetupQR(null);
      setTwoFAToken('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to disable 2FA');
    } finally {
      setTwoFABusy(false);
    }
  };

  return (
    <div className="account-page">
      <div className="page-container">
        <h1 className="page-title">Account</h1>
        {loading ? (
          <div className="loading">Loading profile…</div>
        ) : (
          <>
            <section className="profile-card">
              <div className="profile-row">
                <div className="avatar-circle">{(profile?.username || user?.username || 'U').charAt(0).toUpperCase()}</div>
                <div className="profile-meta">
                  <div className="profile-name">{profile?.username || user?.username}</div>
                  <div className="profile-email">{profile?.email || user?.email}</div>
                  <span className={`role-pill role-${roleLabel}`}>{roleLabel}</span>
                </div>
              </div>
              <form onSubmit={handleSaveProfile} className="profile-form">
                <label>
                  Username
                  <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} />
                </label>
                <label>
                  Email
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </label>
                <button type="submit" className="primary">Save changes</button>
              </form>
            </section>

            <section className="security-card">
              <h2>Security</h2>
              <form onSubmit={handleChangePassword} className="password-form">
                <label>
                  Current password
                  <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
                </label>
                <label>
                  New password
                  <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </label>
                <label>
                  Confirm new password
                  <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                </label>
                <button type="submit" className="primary" disabled={passwordBusy}>{passwordBusy ? 'Updating…' : 'Change password'}</button>
              </form>

              <div className="twofa">
                <div className="twofa-header">
                  <span>Two-factor authentication</span>
                  <span className={`badge ${twoFAEnabled ? 'enabled' : 'disabled'}`}>{twoFAEnabled ? 'Enabled' : 'Disabled'}</span>
                </div>

                {!twoFAEnabled && !twoFASetupQR && (
                  <div style={{ display: 'flex', gap: 12 }}>
                    <button className="secondary" onClick={startEmail2FASetup} disabled={twoFABusy}>
                      {twoFABusy ? 'Starting…' : 'Enable via Email'}
                    </button>
                    <button className="secondary" onClick={start2FASetup} disabled={twoFABusy}>
                      {twoFABusy ? 'Starting…' : 'Enable via Authenticator App'}
                    </button>
                  </div>
                )}

                {twoFASetupQR && (
                  <div className="twofa-setup">
                    <img src={twoFASetupQR} alt="2FA QR Code" />
                    <form onSubmit={confirm2FA} className="twofa-verify-form">
                      <label>
                        Authenticator code
                        <input type="text" value={twoFAToken} onChange={(e) => setTwoFAToken(e.target.value)} placeholder="123456" />
                      </label>
                      <button type="submit" className="primary" disabled={twoFABusy}>{twoFABusy ? 'Verifying…' : 'Verify & enable'}</button>
                    </form>
                  </div>
                )}

                {twoFAEnabled && (
                  <form onSubmit={disableTwoFA} className="twofa-disable-form">
                    <label>
                      Confirm password
                      <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
                    </label>
                    <button type="submit" className="secondary" disabled={twoFABusy}>{twoFABusy ? 'Disabling…' : 'Disable 2FA'}</button>
                  </form>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
};

export default AccountPage;