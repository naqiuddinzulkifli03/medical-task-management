import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './LoginPage.css'
import { toast } from 'react-toastify';

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, loginWithGoogle, requiresTwoFactor, user } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorToken, setTwoFactorToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [isGoogleFlow, setIsGoogleFlow] = useState(false);
  const [lastGoogleToken, setLastGoogleToken] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [apiOnline, setApiOnline] = useState(true);
  // Derived flag: show modal for Google TOTP 2FA
  const showGoogle2FAModal = requiresTwoFactor && isGoogleFlow;
  // Theme: light/dark with persistence
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('theme', theme); } catch {}
  }, [theme]);

  // Dynamic loader for Google Identity Services script scoped to login page
  const loadGoogleScript = () => {
    return new Promise<void>((resolve, reject) => {
      try {
        const w = window as any;
        if (w.google && w.google.accounts && w.google.accounts.id) {
          resolve();
          return;
        }
        const scriptId = 'google-identity-services';
        const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
        if (existing) {
          existing.addEventListener('load', () => resolve());
          existing.addEventListener('error', () => reject(new Error('Failed to load Google script')));
          return;
        }
        const s = document.createElement('script');
        s.id = scriptId;
        s.src = 'https://accounts.google.com/gsi/client';
        s.async = true;
        s.defer = true;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error('Failed to load Google script'));
        document.head.appendChild(s);
      } catch (e) {
        reject(e as any);
      }
    });
  };
  // Initialize Google Identity Services and render the button
  useEffect(() => {
    // Check backend API reachability initially and retry periodically until it is online
    let cancelled = false;
    const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5001/api';
    const base = apiUrl.replace(/\/?api\/?$/, '');
    const healthUrl = `${base}/health`;

    const checkHealth = () => {
      fetch(healthUrl)
        .then((res) => { if (!cancelled) setApiOnline(res.ok); })
        .catch(() => { if (!cancelled) setApiOnline(false); });
    };

    checkHealth();
    const interval = setInterval(checkHealth, 5000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const clientId = process.env.REACT_APP_GOOGLE_CLIENT_ID;

    if (!clientId) {
      setGoogleReady(false);
      return;
    }

    loadGoogleScript()
      .then(() => {
        if (cancelled) return;
        const google = (window as any).google;
        if (google && clientId) {
          google.accounts.id.initialize({
            client_id: clientId,
            callback: async (response: any) => {
              const idToken = response?.credential;
              if (!idToken) return;
              setIsGoogleFlow(true);
              setLastGoogleToken(idToken);
              setLoading(true);
              setError(null);
              try {
                const res = await loginWithGoogle(idToken);

                if (res && res.requiresTwoFactor) {
                  if (res.method === 'email') {
                    toast.info('Check your email for a login verification link.');
                    setIsGoogleFlow(false);
                    setLoading(false);
                    return;
                  }
                  setLoading(false);
                  return; // show TOTP 2FA input for Google flow
                }
                const role = res && 'user' in res && res.user ? res.user.role : user?.role;
                navigateByRole(role);
              } catch (err: any) {
                setError(err?.response?.data?.message || 'Google login failed');
              } finally {
                setLoading(false);
              }
            }
          });
          const el = document.getElementById('googleSignInButton');
          if (el) {
            const google = (window as any).google;
            google.accounts.id.renderButton(el, { theme: 'outline', size: 'large' });
            setGoogleReady(true);
          }
        }
      })
      .catch(() => setGoogleReady(false));
    return () => { cancelled = true; };
  }, [loginWithGoogle, user]);

  const navigateByRole = (role?: 'admin' | 'technician' | 'staff' | 'manager' | undefined) => {
    if (!role) {
      navigate('/');
      return;
    }
    if (role === 'admin' || role === 'manager') navigate('/');
    else if (role === 'technician') navigate('/requests');
    else navigate('/repair-request');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await login(email, password, twoFactorToken || undefined);

      if (res && res.requiresTwoFactor) {
        if (res.method === 'email') {
          toast.info('Check your email for a login verification link.');
          setLoading(false);
          return; // no TOTP input for email method
        }
        setLoading(false);
        return; // show TOTP 2FA input for password flow
      }
      const role = res && 'user' in res && res.user ? res.user.role : user?.role;
      navigateByRole(role);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle2FAVerify = async () => {
    if (!lastGoogleToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await loginWithGoogle(lastGoogleToken, twoFactorToken || undefined);
      const role = res && 'user' in res && res.user ? res.user.role : user?.role;
      navigateByRole(role);
      setIsGoogleFlow(false);
    } catch (err: any) {
      setError(err?.response?.data?.message || '2FA verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`split-auth ${showGoogle2FAModal ? 'modal-open' : ''}`}>
      <div className="visual-panel">
        <div className="brand-block">
          <div className="brand-logo">+</div>
          <h1 className="brand-title">Medical Task Management</h1>
          <p className="brand-tagline">Coordinate repairs, track equipment, stay on top of tasks.</p>
        </div>
      </div>
      <div className="form-panel">
        <div className="panel-actions">
          <button type="button" className="theme-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme">
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
        <div className="auth-card">

        <div className="auth-header">
          <div className="auth-brand">
            <span className="brand-mark" aria-hidden="true">+</span>
            <h2 className="auth-title">Sign in</h2>
          </div>
          <p className="auth-subtitle">Access your medical task dashboard</p>
        </div>
        {error && <div className="auth-error">{error}</div>}

        <div className="oauth">
          <div id="googleSignInButton" />
          {!googleReady && (
            <div className="oauth-hint">
              Configure <code>REACT_APP_GOOGLE_CLIENT_ID</code> to enable Google Sign-In.
            </div>
          )}
          {!apiOnline && (
            <div className="oauth-hint error">
              Backend API unreachable. Ensure the backend server is running.
            </div>
          )}
        </div>

        <div className="divider"><span>or</span></div>

        {/* Hide email/password form when Google flow is active */}
        {!isGoogleFlow && (
          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-group">
              <label>Email</label>
              <input className="form-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@hospital.org" />
            </div>
            <div className="form-group">
              <label>Password</label>
              <div className="input-with-action">
                <input className="form-input" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Your password" />
                <button type="button" className="input-action" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((v) => !v)}>
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            {requiresTwoFactor && (
              <div className="form-group">
                <label>Two-Factor Code</label>
                <input className="form-input" type="text" inputMode="numeric" value={twoFactorToken} onChange={(e) => setTwoFactorToken(e.target.value)} placeholder="6-digit code" />
                <small className="muted">Enter code from authenticator app</small>
              </div>
            )}
            <button type="submit" className="btn-primary" disabled={loading || !apiOnline}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        )}
-        

        <div className="auth-switch">
          <span>New here?</span> <a href="/register">Create an account</a>
        </div>
      </div>
      </div>

      {/* Google 2FA Modal rendered as independent card (sibling to auth-card) */}
      {showGoogle2FAModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="google-2fa-title">
          <div className="modal">
            <h3 id="google-2fa-title" className="modal-title">Two-Factor Verification</h3>
            <p className="modal-subtitle">Enter code from authenticator app</p>
            <div className="form-group">
              <label>Two-Factor Code</label>
              <input className="form-input" type="text" inputMode="numeric" value={twoFactorToken} onChange={(e) => setTwoFactorToken(e.target.value)} placeholder="6-digit code" autoFocus />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn-primary" onClick={handleGoogle2FAVerify} disabled={loading || !twoFactorToken}>
                {loading ? 'Verifying...' : 'Verify'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => { setIsGoogleFlow(false); setTwoFactorToken(''); }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;