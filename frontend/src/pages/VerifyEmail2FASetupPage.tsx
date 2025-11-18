import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { verifyEmail2FASetup } from '../services/authService';
import { toast } from 'react-toastify';

const VerifyEmail2FASetupPage: React.FC = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [status, setStatus] = useState<'pending' | 'success' | 'error'>('pending');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setError('Missing verification token.');
      setStatus('error');
      return;
    }
    verifyEmail2FASetup(token)
      .then(() => {
        toast.success('Email two-factor authentication enabled');
        setStatus('success');
      })
      .catch((err: any) => {
        setError(err?.response?.data?.message || 'Verification failed');
        setStatus('error');
      });
  }, [params]);

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <h2 className="auth-title">Verify Email 2FA</h2>
          <p className="auth-subtitle">Enable two-factor authentication via email</p>
        </div>
        {status === 'pending' && <div>Verifying…</div>}
        {status === 'success' && (
          <>
            <div style={{ marginBottom: 12 }}>Your email-based two-factor authentication is now enabled.</div>
            <button className="btn-primary" onClick={() => navigate('/profile')}>Go to Account</button>
          </>
        )}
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

export default VerifyEmail2FASetupPage;