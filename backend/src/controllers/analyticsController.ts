import { Request, Response } from 'express';
import { getErrorMessage } from '../utils/errors';
import Equipment from '../models/Equipment';
import RepairRequest from '../models/RepairRequest';
import RepairTicket from '../models/RepairTicket';
import AuditLog from '../models/AuditLog';

// Get dashboard analytics data
export const getDashboardAnalytics = async (req: Request, res: Response) => {
  try {
    // Get equipment statistics
    const totalEquipment = await Equipment.countDocuments();
    const functionalEquipment = await Equipment.countDocuments({ status: 'operational' });
    const nonFunctionalEquipment = await Equipment.countDocuments({ status: 'needs_repair' });
    const underMaintenanceEquipment = await Equipment.countDocuments({ status: 'under_maintenance' });

    // Get repair request statistics
    const totalRepairRequests = await RepairRequest.countDocuments();
    const pendingRepairRequests = await RepairRequest.countDocuments({ status: 'pending' });
    const approvedRepairRequests = await RepairRequest.countDocuments({ status: 'approved' });
    const rejectedRepairRequests = await RepairRequest.countDocuments({ status: 'rejected' });

    // Get repair ticket statistics
    const totalRepairTickets = await RepairTicket.countDocuments();
    const openRepairTickets = await RepairTicket.countDocuments({ status: 'pending' });
    const inProgressRepairTickets = await RepairTicket.countDocuments({ status: 'in_progress' });
    const completedRepairTickets = await RepairTicket.countDocuments({ status: 'completed' });

    // Get monthly repair requests (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    
    const monthlyRepairRequests = await RepairRequest.aggregate([
      {
        $match: {
          createdAt: { $gte: sixMonthsAgo }
        }
      },
      {
        $group: {
          _id: { 
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" }
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { "_id.year": 1, "_id.month": 1 }
      }
    ]);

    // Get department-wise equipment distribution
    const departmentDistribution = await Equipment.aggregate([
      {
        $group: {
          _id: "$department",
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);

    // Get recent activities
    const recentActivities = await AuditLog.find()
  .sort({ createdAt: -1 } as Record<string, 1 | -1>)
      .limit(10)
      .populate('user', 'name email');

    res.status(200).json({
      success: true,
      data: {
        equipmentStats: {
          total: totalEquipment,
          functional: functionalEquipment,
          nonFunctional: nonFunctionalEquipment,
          underMaintenance: underMaintenanceEquipment
        },
        repairRequestStats: {
          total: totalRepairRequests,
          pending: pendingRepairRequests,
          approved: approvedRepairRequests,
          rejected: rejectedRepairRequests
        },
        repairTicketStats: {
          total: totalRepairTickets,
          open: openRepairTickets,
          inProgress: inProgressRepairTickets,
          completed: completedRepairTickets
        },
        monthlyRepairRequests,
        departmentDistribution,
        recentActivities
      }
    });
  } catch (error) {
    console.error('Error fetching dashboard analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard analytics',
      error: getErrorMessage(error)
    });
  }
};

// Get equipment maintenance forecast
export const getMaintenanceForecast = async (req: Request, res: Response) => {
  try {
    const currentDate = new Date();
    const nextThreeMonths = new Date();
    nextThreeMonths.setMonth(currentDate.getMonth() + 3);

    // Find equipment due for maintenance in the next 3 months
    const upcomingMaintenance = await Equipment.find({
      nextMaintenanceDate: {
        $gte: currentDate,
        $lte: nextThreeMonths
      }
  }).sort({ nextMaintenanceDate: 1 } as Record<string, 1 | -1>);

    res.status(200).json({
      success: true,
      data: upcomingMaintenance
    });
  } catch (error) {
    console.error('Error fetching maintenance forecast:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch maintenance forecast',
      error: getErrorMessage(error)
    });
  }
};

// Get repair efficiency metrics
export const getRepairEfficiencyMetrics = async (req: Request, res: Response) => {
  try {
    // Calculate average repair time
    const completedRepairs = await RepairTicket.find({ status: 'completed' });
    
    let totalRepairTime = 0;
    let repairsWithValidTimes = 0;
    
    completedRepairs.forEach(repair => {
      const createdAt = repair.createdAt ? new Date(repair.createdAt).getTime() : null;
      let completedAt: number | null = null;

      // Prefer finalEvaluation.date if present
      const finalEvalDate = (repair as any).finalEvaluation?.date;
      if (finalEvalDate) {
        completedAt = new Date(finalEvalDate).getTime();
      } else if (Array.isArray((repair as any).timeline)) {
        // Fallback: find timeline entry with status 'completed'
        const completedEntry = (repair as any).timeline.find((t: any) => t.status === 'completed' && t.date);
        if (completedEntry) {
          completedAt = new Date(completedEntry.date).getTime();
        }
      }

      if (createdAt && completedAt && completedAt >= createdAt) {
        const repairTime = completedAt - createdAt;
        totalRepairTime += repairTime;
        repairsWithValidTimes++;
      }
    });
    
    const averageRepairTime = repairsWithValidTimes > 0 
      ? totalRepairTime / repairsWithValidTimes 
      : 0;
    
    // Convert to days
    const averageRepairDays = averageRepairTime / (1000 * 60 * 60 * 24);
    
    // Get repair success rate
    const totalCompletedRepairs = await RepairTicket.countDocuments({ status: 'completed' });
    const successfulRepairs = await RepairTicket.countDocuments({ 
      status: 'completed',
      outcome: 'successful'
    });
    
    const repairSuccessRate = totalCompletedRepairs > 0 
      ? (successfulRepairs / totalCompletedRepairs) * 100 
      : 0;
    
    res.status(200).json({
      success: true,
      data: {
        averageRepairDays: parseFloat(averageRepairDays.toFixed(2)),
        repairSuccessRate: parseFloat(repairSuccessRate.toFixed(2)),
        totalCompletedRepairs,
        successfulRepairs
      }
    });
  } catch (error) {
    console.error('Error fetching repair efficiency metrics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch repair efficiency metrics',
      error: getErrorMessage(error)
    });
  }
};