import { Request, Response } from 'express';
import AuditLog from '../models/AuditLog';
import { getErrorMessage } from '../utils/errors';

// GET /api/audit-logs
// Supports filters: action, status, user, entityType, entityId, startDate, endDate, severity
// Pagination: page, limit; Sorting: sortBy, sortOrder
export const getAuditLogs = async (req: Request, res: Response) => {
  try {
    const {
      page = '1',
      limit = '10',
      action,
      status,
      user,
      entityType,
      entityId,
      startDate,
      endDate,
      severity,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query as Record<string, string>;

    const filter: any = {};
    if (action) filter.action = action;
    if (status) filter.status = status;
    if (user) filter.user = user;
    if (entityType) filter.entityType = entityType;
    if (entityId) filter.entityId = entityId;
    if (severity) filter.severity = severity;

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    const skip = (Number(page) - 1) * Number(limit);
    const sort: Record<string, 1 | -1> = { [String(sortBy)]: sortOrder === 'desc' ? -1 : 1 };

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('user', 'username email')
        .sort(sort)
        .skip(skip)
        .limit(Number(limit)),
      AuditLog.countDocuments(filter)
    ]);

    res.json({
      success: true,
      data: logs,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch audit logs',
      error: getErrorMessage(error)
    });
  }
};