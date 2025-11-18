import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import './Layout.css';
import NotificationsDropdown from '../Notifications/NotificationsDropdown';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  return (
    <div className="layout">
      <header className="header">
        <div className="logo">
          <h1>Medical Task Manager</h1>
        </div>
        <nav className="nav">
          <ul>
            <li><Link to="/">Dashboard</Link></li>
            <li><Link to="/tasks">Tasks</Link></li>
            <li><Link to="/calendar">Calendar</Link></li>
            <li><Link to="/request-repair" className="request-repair-link">Request Repair</Link></li>
            <li className="notifications-container">
              <button 
                className="notifications-button"
                onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
              >
                <span className="notifications-icon">🔔</span>
                <span className="notifications-badge">2</span>
              </button>
              <NotificationsDropdown 
                isOpen={isNotificationsOpen}
                onClose={() => setIsNotificationsOpen(false)}
              />
            </li>
          </ul>
        </nav>
      </header>
      <div className="main-container">
        <aside className="sidebar">
          <nav>
            <ul>
              <li><Link to="/profile">Profile</Link></li>
              <li><Link to="/settings">Settings</Link></li>
            </ul>
          </nav>
        </aside>
        <main className="main-content">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout; 