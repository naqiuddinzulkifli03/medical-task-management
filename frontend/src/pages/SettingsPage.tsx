import React, { useEffect, useMemo, useState } from 'react';
import './SettingsPage.css';
import { useNavigate } from 'react-router-dom';

const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const [theme, setTheme] = useState<string>(() => localStorage.getItem('pref.theme') || 'light');
  const [dateFormat, setDateFormat] = useState<string>(() => localStorage.getItem('pref.dateFormat') || 'DD/MM/YYYY');
  const [emailAlerts, setEmailAlerts] = useState<boolean>(() => (localStorage.getItem('pref.emailAlerts') || 'true') === 'true');
  const [inAppNotifications, setInAppNotifications] = useState<boolean>(() => (localStorage.getItem('pref.inAppNotifications') || 'true') === 'true');

  const applyTheme = (t: string) => {
    document.documentElement.setAttribute('data-theme', t);
  };

  useEffect(() => {
    applyTheme(theme);
  }, []);

  const savePrefs = () => {
    localStorage.setItem('pref.theme', theme);
    localStorage.setItem('pref.dateFormat', dateFormat);
    localStorage.setItem('pref.emailAlerts', String(emailAlerts));
    localStorage.setItem('pref.inAppNotifications', String(inAppNotifications));
  };

  const saveSettings = () => {
    savePrefs();
    applyTheme(theme);
  };

  const resetSettings = () => {
    setTheme('light');
    setDateFormat('DD/MM/YYYY');
    setEmailAlerts(true);
    setInAppNotifications(true);
    applyTheme('light');
    // Persist defaults
    localStorage.setItem('pref.theme', 'light');
    localStorage.setItem('pref.dateFormat', 'DD/MM/YYYY');
    localStorage.setItem('pref.emailAlerts', 'true');
    localStorage.setItem('pref.inAppNotifications', 'true');
  };

  useEffect(() => { savePrefs(); }, [theme, dateFormat, emailAlerts, inAppNotifications]);

  const sampleDate = useMemo(() => {
    const d = new Date('2025-01-15T13:45:00Z');
    if (dateFormat === 'MM/DD/YYYY') {
      return `${(d.getUTCMonth()+1).toString().padStart(2,'0')}/${d.getUTCDate().toString().padStart(2,'0')}/${d.getUTCFullYear()}`;
    } else if (dateFormat === 'YYYY-MM-DD') {
      return `${d.getUTCFullYear()}-${(d.getUTCMonth()+1).toString().padStart(2,'0')}-${d.getUTCDate().toString().padStart(2,'0')}`;
    }
    return `${d.getUTCDate().toString().padStart(2,'0')}/${(d.getUTCMonth()+1).toString().padStart(2,'0')}/${d.getUTCFullYear()}`;
  }, [dateFormat]);

  return (
    <div className="settings-page">
      <div className="page-container">
        <h1 className="page-title">Settings</h1>

        <section className="settings-card">
          <h2>Appearance</h2>
          <div className="settings-row">
            <div className="option-group">
              <label>
                <input type="radio" name="theme" value="light" checked={theme === 'light'} onChange={() => setTheme('light')} />
                Light
              </label>
              <label>
                <input type="radio" name="theme" value="dark" checked={theme === 'dark'} onChange={() => setTheme('dark')} />
                Dark
              </label>
              <label>
                <input type="radio" name="theme" value="system" checked={theme === 'system'} onChange={() => setTheme('system')} />
                System
              </label>
            </div>
          </div>
        </section>

        <section className="settings-card">
          <h2>Preferences</h2>
          <div className="settings-row">
            <label>
              Date format
              <select value={dateFormat} onChange={(e) => setDateFormat(e.target.value)}>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </label>
          </div>
        </section>

        <section className="settings-card">
          <h2>Notifications</h2>
          <div className="settings-row">
            <label>
              <input type="checkbox" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} />
              Email alerts
            </label>
            <label>
              <input type="checkbox" checked={inAppNotifications} onChange={(e) => setInAppNotifications(e.target.checked)} />
              In-app notifications
            </label>
          </div>
          <a className="manage-link" href="/notifications">Manage notifications</a>
        </section>

        <div className="actions">
          <button className="primary" onClick={saveSettings}>Save settings</button>
          <button className="secondary" onClick={resetSettings}>Reset to defaults</button>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;