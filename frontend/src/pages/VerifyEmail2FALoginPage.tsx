import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { verifyEmail2FALogin, storeToken } from '../services/authService';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';

const VerifyEmail2FALoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { refreshProfile } = useAuth();
  const [status, setStatus] = useState<'pending' | 'success' | 'error'>('pending');
  const [error, setError] = useState<string | null>(null);

  const navigateByRole = (role?: 'admin' | 'technician' | 'staff' | 'manager' | undefined) => {
    if (!role) {
      navigate('/');
      return;
    }
    if (role === 'admin' || role === 'manager') navigate('/');
    else if (role === 'technician') navigate('/requests');
    else navigate('/repair-request');
  };

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setError('Missing verification token.');
      setStatus('error');
      return;
    }
    verifyEmail2FALogin(token)
      .then(async (res) => {
        storeToken(res.token);
        await refreshProfile();
        toast.success('Login verified');
        setStatus('success');
        navigateByRole(res.user?.role);
      })
      .catch((err: any) => {
        setError(err?.response?.data?.message || 'Login verification failed');
        setStatus('error');
      });
  }, [params, refreshProfile]);

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <h2 className="auth-title">Verify Login</h2>
          <p className="auth-subtitle">Confirm your login via email link</p>
        </div>
        {status === 'pending' && <div>Verifying…</div>}
        {status === 'error' && (
          <>
            <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>
            <button className="btn-primary" onClick={() => navigate('/login')}>Back to Login</button>
          </>
        )}
      </div>
    </div>
  );
};

export default VerifyEmail2FALoginPage;