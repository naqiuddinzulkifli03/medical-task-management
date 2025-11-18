import React, { useState, useEffect, useCallback } from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title } from 'chart.js';
import { Pie, Line, Bar, Doughnut } from 'react-chartjs-2';
import './Dashboard.css';
import { getDashboardAnalytics, getMaintenanceForecast } from '../../services/analyticsService';
import { api } from '../../services/apiClient';
import { getUpcomingMaintenance } from '../../services/maintenanceService';
import { useNavigate } from 'react-router-dom';
import { repairService, RepairRequest } from '../../services/repairService';
import { getAllEquipment } from '../../services/equipmentService';

// Register ChartJS components
ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title);

interface DashboardStats {
  totalEquipment: number;
  operationalEquipment: number;
  maintenanceEquipment: number;
  repairEquipment: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  totalReports: number;
  pendingReports: number;
  approvedReports: number;
  totalUsers: number;
  activeUsers: number;
}

interface TaskMetrics {
  byStatus: { status: string; count: number; color: string }[];
  byPriority: { priority: string; count: number; color: string }[];
  byType: { type: string; count: number }[];
  completionTrend: { month: string; completed: number; created: number }[];
}

interface EquipmentMetrics {
  byStatus: { status: string; count: number; color: string }[];
  byDepartment: { department: string; count: number }[];
  maintenanceSchedule: { equipment: string; nextDate: string; type: string }[];
}

const Dashboard: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [taskMetrics, setTaskMetrics] = useState<TaskMetrics | null>(null);
  const [equipmentMetrics, setEquipmentMetrics] = useState<EquipmentMetrics | null>(null);
  const [endoscopyManufacturerCounts, setEndoscopyManufacturerCounts] = useState<{ manufacturer: string; count: number }[]>([]);
  const [selectedTimeRange, setSelectedTimeRange] = useState<string>('30d');
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [repairQueue, setRepairQueue] = useState<RepairRequest[]>([]);
  // removed schedule modal state (quick actions removed)
  const navigate = useNavigate();

  // Mock data for demonstration
  const mockDashboardStats: DashboardStats = {
    totalEquipment: 156,
    operationalEquipment: 124,
    maintenanceEquipment: 18,
    repairEquipment: 14,
    totalTasks: 89,
    completedTasks: 67,
    pendingTasks: 15,
    overdueTasks: 7,
    totalReports: 45,
    pendingReports: 8,
    approvedReports: 37,
    totalUsers: 24,
    activeUsers: 18
  };

  const mockTaskMetrics: TaskMetrics = {
    byStatus: [
      { status: 'Completed', count: 67, color: '#10b981' },
      { status: 'In Progress', count: 15, color: '#f59e0b' },
      { status: 'Pending', count: 7, color: '#ef4444' }
    ],
    byPriority: [
      { priority: 'High', count: 23, color: '#ef4444' },
      { priority: 'Medium', count: 45, color: '#f59e0b' },
      { priority: 'Low', count: 21, color: '#10b981' }
    ],
    byType: [
      { type: 'Preventive Maintenance', count: 34 },
      { type: 'Corrective Maintenance', count: 28 },
      { type: 'Inspection', count: 18 },
      { type: 'Calibration', count: 9 }
    ],
    completionTrend: [
      { month: 'Jan', completed: 45, created: 52 },
      { month: 'Feb', completed: 52, created: 48 },
      { month: 'Mar', completed: 38, created: 41 },
      { month: 'Apr', completed: 41, created: 35 },
      { month: 'May', completed: 35, created: 37 },
      { month: 'Jun', completed: 37, created: 48 }
    ]
  };

  const mockEquipmentMetrics: EquipmentMetrics = {
    byStatus: [
      { status: 'Operational', count: 124, color: '#10b981' },
      { status: 'Under Maintenance', count: 18, color: '#f59e0b' },
      { status: 'Needs Repair', count: 14, color: '#ef4444' }
    ],
    byDepartment: [
      { department: 'Endoscopy', count: 156 }
    ],
    maintenanceSchedule: [
      { equipment: 'Olympus CV-190 Video Processor', nextDate: '2024-01-15', type: 'Preventive' },
      { equipment: 'Fujifilm ELUXEO 7000 System', nextDate: '2024-01-18', type: 'Calibration' },
      { equipment: 'Pentax EPK-i7010 Processor', nextDate: '2024-01-22', type: 'Inspection' },
      { equipment: 'Olympus EVIS EXERA III Light Source', nextDate: '2024-01-25', type: 'Preventive' },
      { equipment: 'Fujifilm Light Source XL-4450', nextDate: '2024-01-28', type: 'Repair' }
    ]
  };

  const fetchDashboardData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [analyticsRes, upcomingRes, allRequests, endoscopyEquipRes] = await Promise.all([
        getDashboardAnalytics(),
        (async () => { try { return await getUpcomingMaintenance(); } catch (_) { return await getMaintenanceForecast(); } })(),
        repairService.getAllRepairRequests().catch(() => []),
        getAllEquipment({ department: 'Endoscopy', limit: 500 })
      ]);
      let reportStatsRes: any = { data: {} };
      try {
        reportStatsRes = await api.get('/reports/statistics');
      } catch (_) {
        reportStatsRes = { data: {} };
      }

      const analyticsData = (analyticsRes && (analyticsRes as any).data) || (analyticsRes as any);
      const equipmentStats = analyticsData?.equipmentStats || {};
      const repairRequestStats = analyticsData?.repairRequestStats || {};
      const repairTicketStats = analyticsData?.repairTicketStats || {};
      const monthlyRepairRequests = analyticsData?.monthlyRepairRequests || [];
      const departmentDistribution = analyticsData?.departmentDistribution || [];

      // Fallback counts from actual repair requests list
      const reqList: any[] = Array.isArray(allRequests) ? allRequests : [];
      const fallbackAwaitingParts = reqList.filter(r => r?.status === 'awaiting_parts').length;
      const fallbackInProgress = reqList.filter(r => r?.status === 'in_progress').length;
      const fallbackPending = reqList.filter(r => r?.status === 'pending').length;

      const stats: DashboardStats = {
        totalEquipment: Number(equipmentStats.total || 0),
        operationalEquipment: Number(equipmentStats.functional || 0),
        maintenanceEquipment: Number(equipmentStats.underMaintenance || 0),
        repairEquipment: Number(equipmentStats.nonFunctional || 0),
        totalTasks: Number(repairTicketStats.total || 0),
        completedTasks: Number(repairTicketStats.completed || 0),
        pendingTasks: Number((repairTicketStats.open || 0) + (repairTicketStats.inProgress || 0)),
        overdueTasks: 0,
        totalReports: Number(reportStatsRes?.data?.totalReports || 0),
        pendingReports: Number(reportStatsRes?.data?.pendingReports || 0),
        approvedReports: Number(reportStatsRes?.data?.approvedReports || 0),
        totalUsers: 0,
        activeUsers: 0
      };

      // Awaiting parts count from various possible sources/keys
      const awaitingPartsFromAnalytics = Number(
        (repairTicketStats?.awaitingParts ??
         repairTicketStats?.awaiting_parts ??
         repairRequestStats?.awaitingParts ??
         repairRequestStats?.awaiting_parts ?? 0)
      );
      const awaitingPartsCount = awaitingPartsFromAnalytics || fallbackAwaitingParts;

      const inProgressFromAnalytics = Number(repairTicketStats?.inProgress ?? 0);
      const inProgressCount = Math.max(inProgressFromAnalytics, fallbackInProgress);
      const pendingFromAnalytics = Number(repairTicketStats?.open ?? repairTicketStats?.pending ?? 0);
      const pendingCount = Math.max(pendingFromAnalytics, fallbackPending);

      const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      const tasks: TaskMetrics = {
        byStatus: [
          { status: 'Completed', count: Number(repairTicketStats.completed || 0), color: '#10b981' },
          { status: 'In Progress', count: inProgressCount + awaitingPartsCount, color: '#f59e0b' },
          { status: 'Pending', count: pendingCount, color: '#ef4444' }
        ],
        byPriority: [],
        byType: [],
        completionTrend: monthlyRepairRequests.map((m: any) => ({
          month: monthNames[(m?._id?.month ?? 1) - 1] || String(m?._id?.month),
          completed: 0,
          created: Number(m?.count || 0)
        }))
      };

      // Normalize upcoming data
      const upcomingRaw: any = upcomingRes as any;
      const scheduleData = Array.isArray(upcomingRaw) ? upcomingRaw : (upcomingRaw?.data || []);

      // Combine repair-in-progress and awaiting parts with under maintenance for the pie chart
      const underMaintenanceBase = Number(equipmentStats.underMaintenance || 0);
      const nonFunctionalBase = Number(equipmentStats.nonFunctional || 0);
      const combinedUnderMaintenance = underMaintenanceBase + inProgressCount + awaitingPartsCount;
      const adjustedNeedsRepair = Math.max(0, nonFunctionalBase - (inProgressCount + awaitingPartsCount));

      const equipment: EquipmentMetrics = {
        byStatus: [
          { status: 'Operational', count: Number(equipmentStats.functional || 0), color: '#10b981' },
          { status: 'Under Maintenance', count: combinedUnderMaintenance, color: '#f59e0b' },
          { status: 'Needs Repair', count: adjustedNeedsRepair, color: '#ef4444' }
        ],
        byDepartment: departmentDistribution.map((d: any) => ({ department: d?._id || 'Unknown', count: Number(d?.count || 0) })),
        maintenanceSchedule: Array.isArray(scheduleData)
          ? scheduleData.slice(0, 5).map((item: any) => ({
              equipment: item?.name || item?._id || 'Equipment',
              nextDate: item?.nextMaintenanceDate || '',
              type: 'Scheduled'
            }))
          : []
      };

      // Compute Endoscopy manufacturer counts with normalization and fallback from repair requests
      const endoList = (endoscopyEquipRes?.data || []) as any[];
      const parseManufacturer = (pd?: string): string | undefined => {
        try {
          const lines = String(pd || '').split('\n');
          for (const line of lines) {
            const m = line.trim().match(/^Manufacturer:\s*(.*)$/i);
            if (m) {
              const val = (m[1] || '').trim();
              if (val) return val;
            }
          }
        } catch (_) {}
        return undefined;
      };
      const normalizeManufacturer = (name?: string): string => {
        const s = String(name || '').trim().toLowerCase();
        if (!s) return 'Unknown';
        if (s === 'fujifilm') return 'Fujifilm';
        if (s === 'olympus') return 'Olympus';
        if (s === 'pentax') return 'Pentax';
        // Title-case fallback
        return (name || '').trim().replace(/\s+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      };
      // Build map from serialNumber to manufacturer from repair requests
      const requestMfgBySerial: Record<string, string> = {};
      reqList.forEach((r: any) => {
        const mfg = normalizeManufacturer(parseManufacturer(r?.problemDescription));
        const sn = String(r?.serialNumber || '').trim();
        if (sn && mfg && mfg !== 'Unknown') requestMfgBySerial[sn] = mfg;
      });
      const countsMap: Record<string, number> = {};
      endoList.forEach((eq) => {
        const raw = (eq?.manufacturer || '').trim();
        const sn = String(eq?.serialNumber || '').trim();
        const fallback = sn && requestMfgBySerial[sn] ? requestMfgBySerial[sn] : undefined;
        const m = normalizeManufacturer(raw || fallback);
        countsMap[m] = (countsMap[m] || 0) + 1;
      });
      const mfgCounts = Object.entries(countsMap).map(([manufacturer, count]) => ({ manufacturer, count }));
      setEndoscopyManufacturerCounts(mfgCounts);

      // Build a repair queue list from repair requests (exclude completed/closed)
      const queueStatuses: RepairRequest['status'][] = ['pending','approved','in_progress','awaiting_parts'];
      const queue = reqList
        .filter((r: RepairRequest) => queueStatuses.includes(r.status))
        .sort((a: RepairRequest, b: RepairRequest) => {
          const aHasOrder = typeof a.queueOrder === 'number';
          const bHasOrder = typeof b.queueOrder === 'number';
          if (aHasOrder && bHasOrder) return (a.queueOrder as number) - (b.queueOrder as number);
          if (aHasOrder && !bHasOrder) return -1; // items with explicit order come first
          if (!aHasOrder && bHasOrder) return 1;
          const ad = new Date(a.incidentDate || a.submissionDate).getTime();
          const bd = new Date(b.incidentDate || b.submissionDate).getTime();
          return ad - bd;
        })
        .slice(0, 5);

      setDashboardStats(stats);
      setTaskMetrics(tasks);
      setEquipmentMetrics(equipment);
      setRepairQueue(queue);
      setError(null);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      setError('Failed to load dashboard data. Showing fallback data.');
      setDashboardStats(mockDashboardStats);
      setTaskMetrics(mockTaskMetrics);
      setEquipmentMetrics(mockEquipmentMetrics);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedTimeRange]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Chart configurations
  const taskStatusChartData = {
    labels: taskMetrics?.byStatus.map(item => item.status) || [],
    datasets: [{
      data: taskMetrics?.byStatus.map(item => item.count) || [],
      backgroundColor: taskMetrics?.byStatus.map(item => item.color) || [],
      borderWidth: 2,
      borderColor: '#ffffff'
    }]
  };

  const equipmentStatusChartData = {
    labels: equipmentMetrics?.byStatus.map(item => item.status) || [],
    datasets: [{
      data: equipmentMetrics?.byStatus.map(item => item.count) || [],
      backgroundColor: equipmentMetrics?.byStatus.map(item => item.color) || [],
      borderWidth: 2,
      borderColor: '#ffffff'
    }]
  };

  const taskTrendChartData = {
    labels: taskMetrics?.completionTrend.map(item => item.month) || [],
    datasets: [
      {
        label: 'Completed Tasks',
        data: taskMetrics?.completionTrend.map(item => item.completed) || [],
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        tension: 0.4,
        fill: true
      },
      {
        label: 'Created Tasks',
        data: taskMetrics?.completionTrend.map(item => item.created) || [],
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        tension: 0.4,
        fill: true
      }
    ]
  };

  const endoscopyManufacturerChartData = {
    labels: endoscopyManufacturerCounts.map(item => item.manufacturer),
    datasets: [{
      label: 'Endoscopy by Manufacturer',
      data: endoscopyManufacturerCounts.map(item => item.count),
      backgroundColor: [
        'rgba(16, 185, 129, 0.8)',
        'rgba(59, 130, 246, 0.8)',
        'rgba(245, 158, 11, 0.8)',
        'rgba(239, 68, 68, 0.8)',
        'rgba(139, 92, 246, 0.8)'
      ],
      borderColor: [
        'rgba(16, 185, 129, 1)',
        'rgba(59, 130, 246, 1)',
        'rgba(245, 158, 11, 1)',
        'rgba(239, 68, 68, 1)',
        'rgba(139, 92, 246, 1)'
      ],
      borderWidth: 1
    }]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          padding: 20,
          usePointStyle: true
        }
      }
    }
  };

  // handleScheduled removed with quick actions/modal

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading dashboard data...</p>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <div>
          <h1>Medical Equipment Management Dashboard</h1>
          <p className="dashboard-subtitle">Real-time overview of equipment, tasks, and system performance</p>
        </div>
        <div className="dashboard-controls">
          <select 
            value={selectedTimeRange} 
            onChange={(e) => setSelectedTimeRange(e.target.value)}
            className="time-range-selector"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="1y">Last year</option>
          </select>
          <button 
            className={`refresh-button ${refreshing ? 'refreshing' : ''}`}
            onClick={fetchDashboardData}
            disabled={refreshing}
          >
            <i className="fas fa-sync-alt"></i>
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div className="error-banner">
          <i className="fas fa-exclamation-triangle"></i>
          <span>{error}</span>
          <button onClick={fetchDashboardData} className="retry-button">
            <i className="fas fa-redo"></i>
            Retry
          </button>
        </div>
      )}

      {/* Key Performance Indicators */}
      <div className="kpi-grid">
        <div className="kpi-card equipment">
          <div className="kpi-icon">
            <i className="fas fa-cogs"></i>
          </div>
          <div className="kpi-content">
            <h3>Equipment Status</h3>
            <div className="kpi-value">{dashboardStats?.operationalEquipment}/{dashboardStats?.totalEquipment}</div>
            <div className="kpi-label">Operational Equipment</div>
            <div className="kpi-trend positive">
              <i className="fas fa-arrow-up"></i>
              {dashboardStats ? (dashboardStats.totalEquipment > 0 ? ((dashboardStats.operationalEquipment / dashboardStats.totalEquipment) * 100).toFixed(1) : '0.0') : 0}% Operational
            </div>
          </div>
        </div>

        <div className="kpi-card tasks">
          <div className="kpi-icon">
            <i className="fas fa-tasks"></i>
          </div>
          <div className="kpi-content">
            <h3>Task Progress</h3>
            <div className="kpi-value">{dashboardStats?.completedTasks}/{dashboardStats?.totalTasks}</div>
            <div className="kpi-label">Completed Tasks</div>
            <div className="kpi-trend positive">
              <i className="fas fa-arrow-up"></i>
              {dashboardStats ? (dashboardStats.totalTasks > 0 ? ((dashboardStats.completedTasks / dashboardStats.totalTasks) * 100).toFixed(1) : '0.0') : 0}% Complete
            </div>
          </div>
        </div>


      </div>

      {/* Charts Grid */}
      <div className="charts-grid">
        <div className="chart-card">
          <div className="chart-header">
            <h3>Task Status Distribution</h3>
            <div className="chart-actions">
              <button className="chart-action-btn">
                <i className="fas fa-expand"></i>
              </button>
            </div>
          </div>
          <div className="chart-container">
            <Doughnut data={taskStatusChartData} options={chartOptions} />
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <h3>Equipment Status</h3>
            <div className="chart-actions">
              <button className="chart-action-btn">
                <i className="fas fa-expand"></i>
              </button>
            </div>
          </div>
          <div className="chart-container">
            <Pie data={equipmentStatusChartData} options={chartOptions} />
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-header">
            <h3>Endoscopy by Manufacturer</h3>
            <div className="chart-actions">
              <button className="chart-action-btn">
                <i className="fas fa-expand"></i>
              </button>
            </div>
          </div>
          <div className="chart-container">
            <Bar data={endoscopyManufacturerChartData} options={chartOptions} />
          </div>
        </div>
      </div>

      {/* Data Tables */}
      <div className="tables-grid">
        <div className="table-card">
          <div className="table-header">
            <h3>Repair Queue</h3>
            <button className="view-all-btn" onClick={() => navigate('/admin/repair-requests')}>View All</button>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Site Name</th>
                  <th>Model</th>
                  <th>Serial No.</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {repairQueue.map((r) => (
                  <tr key={r.requestId}>
                    <td>{new Date(r.incidentDate || r.submissionDate).toLocaleDateString()}</td>
                    <td>
                      {r.hospitalName}
                      {r.origin === 'inventory' && (
                        <span className="status-badge status-inventory-flag" title="Linked Inventory item" style={{ marginLeft: 8 }}>Inventory</span>
                      )}
                    </td>
                    <td>{r.modelNumber}</td>
                    <td>{r.serialNumber}</td>
                    <td>
                      {/* Single display status: IER replaces base status if present, else latest */}
                      {(() => {
                        const disp = computeDisplayStatus(r);
                        return <span className={`status-badge ${disp.className}`}>{disp.label}</span>;
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>


      </div>

      {/* Quick Actions removed per request */}
    </div>
  );
};

export default Dashboard;

// Map internal statuses to user-requested labels
const labelForStatus = (s: RepairRequest['status']) => {
  const map: Record<string, string> = {
    pending: 'Pending',
    approved: 'Approved',
    in_progress: 'Proceed With Repair',
    awaiting_parts: 'Quality Check (QC)',
    rejected: 'Return Without Repair',
    completed: 'FER',
    closed: 'Completed'
  };
  return map[s] || String(s).replace('_', ' ').toUpperCase();
};

// Read UI-only IER proceed markers from local storage (shared with Progress page)
const getIERProceed = (requestId: string): { timestamp: string } | null => {
  try {
    const key = 'ierProceedMap';
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const map = JSON.parse(raw || '{}');
    const val = map[requestId];
    if (!val) return null;
    return { timestamp: String(val.timestamp || new Date().toISOString()) };
  } catch {
    return null;
  }
};

// Compute a single display status: prefer latest status history, but if IER marker exists and is latest, show IER
const computeDisplayStatus = (r: RepairRequest): { label: string; className: string } => {
  try {
    const history = Array.isArray(r.statusHistory) ? [...r.statusHistory] : [];
    const ier = getIERProceed(r.requestId);
    if (ier && !history.some(h => String(h.status || '').toUpperCase() === 'IER')) {
      history.push({ status: 'IER' as any, timestamp: ier.timestamp } as any);
    }
    const latest = history.length
      ? history.reduce((a, b) => {
          const at = new Date(a.timestamp || 0).getTime();
          const bt = new Date(b.timestamp || 0).getTime();
          return at >= bt ? a : b;
        })
      : null;
    const raw = String(latest?.status || r.status || '').toLowerCase();
    if (raw === 'ier') {
      return { label: 'IER', className: 'status-IER' };
    }
    const label = labelForStatus(raw as any);
    return { label, className: `status-${raw}` };
  } catch {
    const label = labelForStatus(r.status);
    return { label, className: `status-${r.status}` };
  }
};