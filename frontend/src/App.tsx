import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import './App.css';
import Dashboard from './components/Dashboard/Dashboard';
import NotificationsPage from './components/Notifications/NotificationsPage';
import RepairRequestForm from './components/RepairRequest/RepairRequestForm';
import RepairRequestPage from './pages/RepairRequestPage';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import TestConnection from './components/TestConnection/TestConnection';
import Navbar from './components/Navbar/Navbar';
import InventoryList from './components/Inventory/InventoryList';
import InitialEvaluationReport from './components/IER/InitialEvaluationReport';
import QuotationForm from './components/Quotation/QuotationForm';
import MaintenanceScheduler from './components/Maintenance/MaintenanceScheduler';
import ProgressPage from './components/Progress/ProgressPage';
import AuditLogPage from './components/AuditLog/AuditLogPage';
import FinalReportGeneration from './components/RepairRequest/FinalReportGeneration';
import RepairRequestReview from './components/RepairRequest/RepairRequestReview';
import TechnicianWorkflow from './components/RepairRequest/TechnicianWorkflow';
import RepairRequestDetails from './components/RepairRequest/RepairRequestDetails';
import TechnicianRequestsList from './components/RepairRequest/TechnicianRequestsList';
import AdminRepairRequestsList from './components/RepairRequest/AdminRepairRequestsList';
import ReportPage from './components/Reports/ReportPage';
import ProtectedRoute from './components/Auth/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import AccountPage from './pages/AccountPage';
import SettingsPage from './pages/SettingsPage';
import VerifyEmail2FASetupPage from './pages/VerifyEmail2FASetupPage';
import VerifyEmail2FALoginPage from './pages/VerifyEmail2FALoginPage';
import EquipmentManagement from './components/Equipment/EquipmentManagement';
import UpcomingMaintenance from './pages/UpcomingMaintenance';
import ConvertToProgressPage from './components/Inventory/ConvertToProgressPage';

function App() {
  return (
    <Router>
      <div className="app">
        <Navbar />
        <main className="main-content">
      <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-2fa-email-setup" element={<VerifyEmail2FASetupPage />} />
            <Route path="/verify-2fa-email-login" element={<VerifyEmail2FALoginPage />} />

            {/* Public demo/test route */}
            <Route path="/test" element={<TestConnection />} />

            {/* Authenticated routes (any role) */}
            <Route element={<ProtectedRoute />}> 
              <Route path="/" element={<Dashboard />} />
              <Route path="/tasks" element={<div>Tasks Page Coming Soon</div>} />
              <Route path="/calendar" element={<div>Calendar Page Coming Soon</div>} />
              <Route path="/profile" element={<AccountPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              {/* Submit repair restricted below for staff only */}
              <Route path="/inventory" element={<InventoryList />} />
              {/* Convert page removed from general auth; moved to admin-only below */}
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/report" element={<ReportPage />} />
              <Route path="/repair-requests/:id/generate-report" element={<FinalReportGeneration />} />
              {/* Generic staff route shows read-only details */}
              <Route path="/repair-requests/:id" element={<RepairRequestDetails />} />
              <Route path="/ier" element={<InitialEvaluationReport />} />
              <Route path="/equipment" element={<EquipmentManagement />} />
              <Route path="/maintenance/upcoming" element={<UpcomingMaintenance />} />
            </Route>

            {/* Staff-only routes */}
            <Route element={<ProtectedRoute roles={["staff"]} />}> 
              <Route path="/submit-repair" element={<RepairRequestForm />} />
              <Route path="/repair-request" element={<RepairRequestPage />} />
              <Route path="/requests" element={<NotificationsPage />} />
            </Route>

            {/* Admin or Manager: Audit Log */}
            <Route element={<ProtectedRoute roles={["admin", "manager", "staff"]} />}> 
              <Route path="/audit-log" element={<AuditLogPage />} />
            </Route>

            {/* Admin-only routes */}
            <Route element={<ProtectedRoute roles={["admin"]} />}> 
              <Route path="/admin" element={<Dashboard />} />
              <Route path="/admin/repair-requests" element={<NotificationsPage />} />
              <Route path="/admin/repair-requests/:id" element={<RepairRequestReview />} />
              {/* Convert page is admin-only */}
              <Route path="/inventory/convert/:id" element={<ConvertToProgressPage />} />
            </Route>

            {/* Admin or Technician routes */}
            <Route element={<ProtectedRoute roles={["admin", "technician"]} />}> 
              <Route path="/maintenance" element={<MaintenanceScheduler />} />
              <Route path="/quotation" element={<QuotationForm />} />
              <Route path="/technician/repair-requests" element={<TechnicianRequestsList />} />
              <Route path="/technician/repair-requests/:id" element={<TechnicianWorkflow />} />
            </Route>
          </Routes>
        </main>
        <ToastContainer
          position="top-right"
          autoClose={5000}
          hideProgressBar={false}
          newestOnTop
          closeOnClick
          rtl={false}
          pauseOnFocusLoss
          draggable
          pauseOnHover
        />
      </div>
    </Router>
  );
}

export default App;
