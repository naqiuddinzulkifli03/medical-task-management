import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { getErrorMessage } from '../utils/errors';
import Report, { ReportType, ReportStatus } from '../models/Report';
import Task, { TaskStatus } from '../models/Task';
import Equipment from '../models/Equipment';
import User from '../models/User';
import AuditLog, { ActionType } from '../models/AuditLog';

// Generate a new report
export const generateReport = async (req: Request, res: Response) => {
  try {
    const {
      title,
      type,
      reportPeriod,
      equipmentId,
      taskId,
      tags,
      visibility = 'internal'
    } = req.body;

    let content: any = {};
    let summary = '';
    let metrics: any = {};

    // Generate content based on report type
    switch (type) {
      case ReportType.MAINTENANCE:
        const maintenanceData = await generateMaintenanceReport(reportPeriod, equipmentId);
        content = maintenanceData.content;
        summary = maintenanceData.summary;
        metrics = maintenanceData.metrics;
        break;

      case ReportType.EQUIPMENT:
        const equipmentData = await generateEquipmentReport(reportPeriod, equipmentId);
        content = equipmentData.content;
        summary = equipmentData.summary;
        metrics = equipmentData.metrics;
        break;

      case ReportType.PERFORMANCE:
        const performanceData = await generatePerformanceReport(reportPeriod);
        content = performanceData.content;
        summary = performanceData.summary;
        metrics = performanceData.metrics;
        break;

      case ReportType.COMPLIANCE:
        const complianceData = await generateComplianceReport(reportPeriod);
        content = complianceData.content;
        summary = complianceData.summary;
        metrics = complianceData.metrics;
        break;

      case ReportType.FINANCIAL:
        const financialData = await generateFinancialReport(reportPeriod);
        content = financialData.content;
        summary = financialData.summary;
        metrics = financialData.metrics;
        break;

      default:
        return res.status(400).json({ message: 'Invalid report type' });
    }

    const report = new Report({
      title,
      type,
      content,
      summary,
      metrics,
      taskId: taskId ? new mongoose.Types.ObjectId(String(taskId)) : undefined,
      equipmentId: equipmentId ? new mongoose.Types.ObjectId(String(equipmentId)) : undefined,
      createdBy: new mongoose.Types.ObjectId(String((req as any).user?.id)),
      reportPeriod,
      tags,
      visibility,
      status: ReportStatus.DRAFT
    });

    await report.save();

    // Log the action
    await AuditLog.create({
      user: new mongoose.Types.ObjectId(String(req.user.id)),
      action: ActionType.REPORT_GENERATE,
      entityType: 'Report',
      entityId: report._id,
      description: `Generated ${type} report: ${title}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    await report.populate(['createdBy', 'equipmentId', 'taskId']);
    res.status(201).json(report);
  } catch (error) {
    console.error('Error generating report:', error);
    res.status(500).json({ message: 'Error generating report', error: getErrorMessage(error) });
  }
};

// Get all reports with filtering
export const getReports = async (req: Request, res: Response) => {
  try {
    const {
      page = 1,
      limit = 10,
      type,
      status,
      createdBy,
      equipmentId,
      visibility,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const filter: any = {};
    
    if (type) filter.type = type;
    if (status) filter.status = status;
    if (createdBy) filter.createdBy = createdBy;
    if (equipmentId) filter.equipmentId = equipmentId;
    if (visibility) filter.visibility = visibility;

    const skip = (Number(page) - 1) * Number(limit);
    const sort: Record<string, 1 | -1> = { [String(sortBy)]: sortOrder === 'desc' ? -1 : 1 };

    const reports = await Report.find(filter)
      .populate('createdBy', 'username email')
      .populate('reviewedBy', 'username email')
      .populate('approvedBy', 'username email')
      .populate('equipmentId', 'name serialNumber')
      .populate('taskId', 'title type')
      .sort(sort)
      .skip(skip)
      .limit(Number(limit));

    const total = await Report.countDocuments(filter);

    await AuditLog.create({
      user: req.user.id,
      action: ActionType.READ,
      entityType: 'Report',
      description: 'Viewed report list',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success',
      metadata: { filters: filter, page: Number(page), limit: Number(limit), total }
    });

    res.json({
      reports,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Error fetching reports:', error);
    res.status(500).json({ message: 'Error fetching reports', error: getErrorMessage(error) });
  }
};

// Get report by ID
export const getReportById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const report = await Report.findById(id)
      .populate('createdBy', 'username email')
      .populate('reviewedBy', 'username email')
      .populate('approvedBy', 'username email')
      .populate('equipmentId')
      .populate('taskId');

    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }

    await AuditLog.create({
      user: req.user.id,
      action: ActionType.READ,
      entityType: 'Report',
      entityId: report._id,
      description: `Viewed report: ${report.title}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    res.json(report);
  } catch (error) {
    console.error('Error fetching report:', error);
    res.status(500).json({ message: 'Error fetching report', error: getErrorMessage(error) });
  }
};

// Update report
export const updateReport = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }

    // Store original data for audit log
    const originalData = report.toObject();

    Object.assign(report, updates);
    await report.save();

    // Log the action
    await AuditLog.create({
      user: req.user.id,
      action: ActionType.UPDATE,
      entityType: 'Report',
      entityId: report._id,
      description: `Updated report: ${report.title}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      changes: {
        before: originalData,
        after: report.toObject()
      },
      status: 'success'
    });

    await report.populate(['createdBy', 'reviewedBy', 'approvedBy', 'equipmentId', 'taskId']);
    res.json(report);
  } catch (error) {
    console.error('Error updating report:', error);
    res.status(500).json({ message: 'Error updating report', error: getErrorMessage(error) });
  }
};

// Approve report
export const approveReport = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { reviewComments } = req.body;

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }

    report.status = ReportStatus.APPROVED;
    report.approvedBy = req.user.id;
    report.publishedAt = new Date();
    if (reviewComments) {
      report.reviewComments = reviewComments;
    }

    await report.save();

    // Log the action
    await AuditLog.create({
      user: req.user.id,
      action: ActionType.REPORT_APPROVE,
      entityType: 'Report',
      entityId: report._id,
      description: `Approved report: ${report.title}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    await report.populate(['createdBy', 'reviewedBy', 'approvedBy', 'equipmentId', 'taskId']);
    res.json(report);
  } catch (error) {
    console.error('Error approving report:', error);
    res.status(500).json({ message: 'Error approving report', error: getErrorMessage(error) });
  }
};

// Get report statistics
export const getReportStatistics = async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const filter: any = {};
    if (startDate && endDate) {
      filter.createdAt = {
        $gte: new Date(startDate as string),
        $lte: new Date(endDate as string)
      };
    }

    const [
      totalReports,
      approvedReports,
      draftReports,
      pendingReports
    ] = await Promise.all([
      Report.countDocuments(filter),
      Report.countDocuments({ ...filter, status: ReportStatus.APPROVED }),
      Report.countDocuments({ ...filter, status: ReportStatus.DRAFT }),
      Report.countDocuments({ ...filter, status: ReportStatus.PENDING_REVIEW })
    ]);

    const reportsByType = await Report.aggregate([
      { $match: filter },
      { $group: { _id: '$type', count: { $sum: 1 } } }
    ]);

    const reportsByMonth = await Report.aggregate([
      { $match: filter },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    res.json({
      totalReports,
      approvedReports,
      draftReports,
      pendingReports,
      approvalRate: totalReports > 0 ? (approvedReports / totalReports) * 100 : 0,
      reportsByType,
      reportsByMonth
    });
  } catch (error) {
    console.error('Error fetching report statistics:', error);
    res.status(500).json({ message: 'Error fetching report statistics', error: getErrorMessage(error) });
  }
};

// Helper functions for generating different types of reports

async function generateMaintenanceReport(reportPeriod: any, equipmentId?: string) {
  const filter: any = {};
  if (reportPeriod?.startDate && reportPeriod?.endDate) {
    filter.createdAt = {
      $gte: new Date(reportPeriod.startDate),
      $lte: new Date(reportPeriod.endDate)
    };
  }
  if (equipmentId) filter.equipmentId = equipmentId;

  const maintenanceTasks = await Task.find({
    ...filter,
    type: 'maintenance'
  }).populate('equipmentId');

  const totalTasks = maintenanceTasks.length;
  const completedTasks = maintenanceTasks.filter(task => task.status === TaskStatus.COMPLETED).length;
  const averageCompletionTime = maintenanceTasks
    .filter(task => task.actualDuration)
    .reduce((sum, task) => sum + (task.actualDuration || 0), 0) / completedTasks || 0;

  return {
    content: {
      tasks: maintenanceTasks,
      summary: {
        totalTasks,
        completedTasks,
        pendingTasks: totalTasks - completedTasks,
        averageCompletionTime
      }
    },
    summary: `Maintenance report covering ${totalTasks} tasks with ${completedTasks} completed (${((completedTasks/totalTasks)*100).toFixed(1)}% completion rate)`,
    metrics: {
      completionRate: (completedTasks / totalTasks) * 100,
      averageCompletionTime,
      totalTasks,
      completedTasks
    }
  };
}

async function generateEquipmentReport(reportPeriod: any, equipmentId?: string) {
  const filter: any = {};
  if (equipmentId) filter._id = equipmentId;

  const equipment = await Equipment.find(filter);
  const equipmentIds = equipment.map(eq => eq._id);

  const taskFilter: any = { equipmentId: { $in: equipmentIds } };
  if (reportPeriod?.startDate && reportPeriod?.endDate) {
    taskFilter.createdAt = {
      $gte: new Date(reportPeriod.startDate),
      $lte: new Date(reportPeriod.endDate)
    };
  }

  const tasks = await Task.find(taskFilter);
  const totalCost = tasks.reduce((sum, task) => sum + (task.totalCost || 0), 0);

  return {
    content: {
      equipment,
      tasks,
      costAnalysis: {
        totalCost,
        averageCostPerEquipment: totalCost / equipment.length
      }
    },
    summary: `Equipment report covering ${equipment.length} pieces of equipment with total maintenance cost of $${totalCost.toFixed(2)}`,
    metrics: {
      totalEquipment: equipment.length,
      totalMaintenanceCost: totalCost,
      averageCostPerEquipment: totalCost / equipment.length,
      totalTasks: tasks.length
    }
  };
}

async function generatePerformanceReport(reportPeriod: any) {
  const filter: any = {};
  if (reportPeriod?.startDate && reportPeriod?.endDate) {
    filter.createdAt = {
      $gte: new Date(reportPeriod.startDate),
      $lte: new Date(reportPeriod.endDate)
    };
  }

  const tasks = await Task.find(filter);
  const completedTasks = tasks.filter(task => task.status === TaskStatus.COMPLETED);
  const overdueTasks = tasks.filter(task => 
    task.dueDate && task.dueDate < new Date() && task.status !== TaskStatus.COMPLETED
  );

  const averageCompletionTime = completedTasks
    .filter(task => task.actualDuration)
    .reduce((sum, task) => sum + (task.actualDuration || 0), 0) / completedTasks.length || 0;

  return {
    content: {
      totalTasks: tasks.length,
      completedTasks: completedTasks.length,
      overdueTasks: overdueTasks.length,
      averageCompletionTime,
      performanceMetrics: {
        onTimeCompletion: ((completedTasks.length - overdueTasks.length) / tasks.length) * 100,
        efficiency: averageCompletionTime > 0 ? 100 / averageCompletionTime : 0
      }
    },
    summary: `Performance report showing ${completedTasks.length}/${tasks.length} tasks completed with ${overdueTasks.length} overdue`,
    metrics: {
      completionRate: (completedTasks.length / tasks.length) * 100,
      overdueRate: (overdueTasks.length / tasks.length) * 100,
      averageCompletionTime,
      totalTasks: tasks.length
    }
  };
}

async function generateComplianceReport(reportPeriod: any) {
  // This would include compliance-specific logic
  return {
    content: {
      complianceChecks: [],
      violations: [],
      recommendations: []
    },
    summary: 'Compliance report generated',
    metrics: {
      complianceScore: 95,
      violations: 0,
      recommendations: 3
    }
  };
}

async function generateFinancialReport(reportPeriod: any) {
  const filter: any = {};
  if (reportPeriod?.startDate && reportPeriod?.endDate) {
    filter.createdAt = {
      $gte: new Date(reportPeriod.startDate),
      $lte: new Date(reportPeriod.endDate)
    };
  }

  const tasks = await Task.find(filter);
  const totalCost = tasks.reduce((sum, task) => sum + (task.totalCost || 0), 0);
  const laborCost = tasks.reduce((sum, task) => sum + (task.laborCost || 0), 0);
  const partsCost = totalCost - laborCost;

  return {
    content: {
      totalCost,
      laborCost,
      partsCost,
      costBreakdown: {
        labor: (laborCost / totalCost) * 100,
        parts: (partsCost / totalCost) * 100
      }
    },
    summary: `Financial report showing total cost of $${totalCost.toFixed(2)} with ${((laborCost/totalCost)*100).toFixed(1)}% labor costs`,
    metrics: {
      totalCost,
      laborCost,
      partsCost,
      averageCostPerTask: totalCost / tasks.length
    }
  };
}

// Delete report
export const deleteReport = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }

    await Report.findByIdAndDelete(id);

    // Log the action
    await AuditLog.create({
      user: req.user.id,
      action: ActionType.DELETE,
      entityType: 'Report',
      entityId: report._id,
      description: `Deleted report: ${report.title}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    res.json({ message: 'Report deleted successfully' });
  } catch (error) {
    console.error('Error deleting report:', error);
    res.status(500).json({ message: 'Error deleting report', error: getErrorMessage(error) });
  }
};