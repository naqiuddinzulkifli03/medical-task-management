import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import './Navbar.css';
import NotificationBadge from '../Notifications/NotificationBadge';
import { useAuth } from '../../context/AuthContext';

const Navbar: React.FC = () => {
  const location = useLocation();
  const { user, logout } = useAuth();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <Link to="/" className="navbar-brand">
          <i className="fas fa-hospital-user"></i>
          Medical Task Management
        </Link>

        {/* Show full navigation only when authenticated */}
         {user && (
           <div className="navbar-links">
             {user?.role === 'staff' ? (
               <>
                 <Link 
                   to="/repair-request" 
                   className={`nav-link ${location.pathname === '/repair-request' ? 'active' : ''}`}
                 >
                   <i className="fas fa-wrench"></i>
                   <span>Submit Repair</span>
                 </Link>
                 <Link 
                   to="/requests" 
                   className={`nav-link ${location.pathname === '/requests' ? 'active' : ''}`}
                 >
                   <i className="fas fa-inbox"></i>
                   <span>Request</span>
                 </Link>
               </>
             ) : (
               <>
                 <Link 
                   to="/" 
                   className={`nav-link ${location.pathname === '/' ? 'active' : ''}`}
                 >
                   <i className="fas fa-chart-line"></i>
                   <span>Dashboard</span>
                 </Link>
                 <Link 
                   to="/inventory" 
                   className={`nav-link ${location.pathname === '/inventory' ? 'active' : ''}`}
                 >
                   <i className="fas fa-boxes"></i>
                   <span>Inventory</span>
                 </Link>
                 <Link 
                   to="/progress" 
                   className={`nav-link ${location.pathname === '/progress' ? 'active' : ''}`}
                 >
                   <i className="fas fa-tasks"></i>
                   <span>Progress</span>
                 </Link>
                 <Link 
                   to="/report" 
                   className={`nav-link ${location.pathname === '/report' ? 'active' : ''}`}
                 >
                   <i className="fas fa-file-alt"></i>
                   <span>Report</span>
                 </Link>
                 {user?.role === 'technician' && (
                   <Link 
                     to="/technician/repair-requests" 
                     className={`nav-link ${location.pathname === '/technician/repair-requests' ? 'active' : ''}`}
                   >
                     <i className="fas fa-tools"></i>
                     <span>My Repairs</span>
                   </Link>
                 )}
                 {user?.role === 'admin' && (
                   <Link 
                     to="/admin/repair-requests" 
                     className={`nav-link ${location.pathname === '/admin/repair-requests' ? 'active' : ''}`}
                   >
                     <i className="fas fa-clipboard-list"></i>
                     <span>Repair Requests</span>
                   </Link>
                 )}
                 {user?.role === 'admin' && (
                   <Link 
                     to="/audit-log" 
                     className={`nav-link ${location.pathname === '/audit-log' ? 'active' : ''}`}
                   >
                     <i className="fas fa-clipboard-list"></i>
                     <span>Audit Log</span>
                   </Link>
                 )}
               </>
             )}
           </div>
         )}

        <div className="navbar-actions">
          {user ? (
            <>
              {/* Theme toggle removed per request */}
              <div className="auth-info">
                <div className="user-menu-container" ref={userMenuRef}>
                  <button
                    className="user-chip"
                    onClick={() => setUserMenuOpen((o) => !o)}
                    aria-haspopup="menu"
                    aria-expanded={userMenuOpen}
                  >
                    <div className="user-avatar">{(user.username || user.email || 'U').charAt(0).toUpperCase()}</div>
                    <div className="user-meta">
                      <span className="user-name">{user.username || user.email}</span>
                      <span className="role-badge">{user.role}</span>
                    </div>
                    <i className="fas fa-chevron-down user-caret" aria-hidden="true"></i>
                  </button>

                  {userMenuOpen && (
                    <div className="user-menu-dropdown" role="menu">
                      <Link to="/profile" className="menu-item" role="menuitem">
                        <i className="fas fa-user" aria-hidden="true"></i>
                        <span>Account</span>
                      </Link>
                      <Link to="/settings" className="menu-item" role="menuitem">
                        <i className="fas fa-cog" aria-hidden="true"></i>
                        <span>Settings</span>
                      </Link>
                      <Link to="/notifications" className="menu-item" role="menuitem">
                        <i className="fas fa-bell" aria-hidden="true"></i>
                        <span>Notifications</span>
                      </Link>
                    </div>
                  )}
                </div>

                <div className="notification-badge-wrapper">
                  <NotificationBadge />
                </div>
              </div>
              <button className="logout-btn" onClick={logout}>Logout</button>
            </>
          ) : (
            <>
              {/* Theme toggle removed per request */}
              <Link to="/login" className="login-link">Staff Login</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;