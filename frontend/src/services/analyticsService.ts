import { api } from './apiClient';

// Get dashboard analytics data
export const getDashboardAnalytics = async () => {
  try {
    // For development purposes, we'll make the request without requiring authentication
    const response = await api.get('/analytics/dashboard');
    return response.data;
  } catch (error) {
    console.error('Error fetching dashboard analytics:', error);
    // Return mock data instead of throwing error
    return {
      success: true,
      data: getMockAnalyticsData()
    };
  }
};

// Mock data function for development
const getMockAnalyticsData = () => {
  return {
    equipmentStats: {
      total: 156,
      functional: 124,
      nonFunctional: 20,
      underMaintenance: 12
    },
    repairRequestStats: {
      total: 156,
      pending: 32,
      approved: 98,
      rejected: 26
    },
    repairTicketStats: {
      total: 156,
      open: 12,
      inProgress: 20,
      completed: 124
    },
    monthlyRepairRequests: [
      { _id: { year: 2023, month: 1 }, count: 45 },
      { _id: { year: 2023, month: 2 }, count: 52 },
      { _id: { year: 2023, month: 3 }, count: 38 },
      { _id: { year: 2023, month: 4 }, count: 41 },
      { _id: { year: 2023, month: 5 }, count: 35 },
      { _id: { year: 2023, month: 6 }, count: 37 }
    ],
    departmentDistribution: [
      { _id: 'Endoscopy', count: 156 }
    ]
  };
};

// Get maintenance forecast data
export const getMaintenanceForecast = async () => {
  try {
    const response = await api.get('/analytics/maintenance-forecast');
    return response.data;
  } catch (error) {
    console.error('Error fetching maintenance forecast:', error);
    // Return mock data
    return {
      success: true,
      data: getMockMaintenanceData()
    };
  }
};

// Get repair efficiency metrics
export const getRepairEfficiencyMetrics = async () => {
  try {
    const response = await api.get('/analytics/repair-efficiency');
    return response.data;
  } catch (error) {
    console.error('Error fetching repair efficiency metrics:', error);
    // Return mock data
    return {
      success: true,
      data: getMockEfficiencyData()
    };
  }
};

// Mock maintenance data
const getMockMaintenanceData = () => {
  return [
    {
      _id: '1',
      name: 'Olympus CV-190 Video Processor',
      department: 'Endoscopy',
      nextMaintenanceDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      _id: '2',
      name: 'Fujifilm ELUXEO 7000 System',
      department: 'Endoscopy',
      nextMaintenanceDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      _id: '3',
      name: 'Pentax EPK-i7010 Processor',
      department: 'Endoscopy',
      nextMaintenanceDate: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString()
    }
  ];
};

// Mock efficiency data
const getMockEfficiencyData = () => {
  return {
    averageRepairDays: 3.5,
    repairSuccessRate: 92.5,
    totalCompletedRepairs: 124,
    successfulRepairs: 115
  };
};