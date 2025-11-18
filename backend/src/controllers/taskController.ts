import { Request, Response } from 'express';
import { getErrorMessage } from '../utils/errors';
import Task, { TaskStatus, TaskPriority, TaskType } from '../models/Task';
import Equipment from '../models/Equipment';
import User from '../models/User';
import AuditLog, { ActionType } from '../models/AuditLog';

// Create a new task
export const createTask = async (req: Request, res: Response) => {
  try {
    const {
      title,
      description,
      type,
      priority,
      equipmentId,
      assignedTo,
      estimatedDuration,
      scheduledDate,
      dueDate
    } = req.body;

    // Verify equipment exists
    const equipment = await Equipment.findById(equipmentId);
    if (!equipment) {
      return res.status(404).json({ message: 'Equipment not found' });
    }

    // Verify assigned user exists if provided
    if (assignedTo) {
      const assignedUser = await User.findById(assignedTo);
      if (!assignedUser) {
        return res.status(404).json({ message: 'Assigned user not found' });
      }
    }

    const task = new Task({
      title,
      description,
      type,
      priority: priority || TaskPriority.MEDIUM,
      equipmentId,
      createdBy: (req as any).user?.id,
      assignedTo,
      estimatedDuration,
      scheduledDate,
      dueDate
    });

    await task.save();

    // Log the action
    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.CREATE,
      entityType: 'Task',
      entityId: task._id,
      description: `Created task: ${title}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    await task.populate(['equipmentId', 'createdBy', 'assignedTo']);
    res.status(201).json(task);
  } catch (error) {
    console.error('Error creating task:', error);
    res.status(500).json({ message: 'Error creating task', error: getErrorMessage(error) });
  }
};

// Get all tasks with filtering and pagination
export const getTasks = async (req: Request, res: Response) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      priority,
      type,
      assignedTo,
      equipmentId,
      createdBy,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const filter: any = {};
    
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (type) filter.type = type;
    if (assignedTo) filter.assignedTo = assignedTo;
    if (equipmentId) filter.equipmentId = equipmentId;
    if (createdBy) filter.createdBy = createdBy;

    const skip = (Number(page) - 1) * Number(limit);
    const sort: Record<string, 1 | -1> = { [String(sortBy)]: sortOrder === 'desc' ? -1 : 1 };

    const tasks = await Task.find(filter)
      .populate('equipmentId', 'name serialNumber department')
      .populate('createdBy', 'username email')
      .populate('assignedTo', 'username email')
      .sort(sort)
      .skip(skip)
      .limit(Number(limit));

    const total = await Task.countDocuments(filter);

    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.READ,
      entityType: 'Task',
      description: 'Viewed task list',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success',
      metadata: { filters: filter, page: Number(page), limit: Number(limit), total }
    });

    res.json({
      tasks,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Error fetching tasks:', error);
    res.status(500).json({ message: 'Error fetching tasks', error: getErrorMessage(error) });
  }
};

// Get task by ID
export const getTaskById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const task = await Task.findById(id)
      .populate('equipmentId')
      .populate('createdBy', 'username email')
      .populate('assignedTo', 'username email')
      .populate('notes.createdBy', 'username email');

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.READ,
      entityType: 'Task',
      entityId: task._id,
      description: `Viewed task: ${task.title}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    res.json(task);
  } catch (error) {
    console.error('Error fetching task:', error);
    res.status(500).json({ message: 'Error fetching task', error: getErrorMessage(error) });
  }
};

// Update task
export const updateTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Store original data for audit log
    const originalData = task.toObject();

    // Update task
    Object.assign(task, updates);

    // Set start date when status changes to IN_PROGRESS
    if (updates.status === TaskStatus.IN_PROGRESS && !task.startDate) {
      task.startDate = new Date();
    }

    // Set completion date when status changes to COMPLETED
    if (updates.status === TaskStatus.COMPLETED && !task.completionDate) {
      task.completionDate = new Date();
      
      // Calculate actual duration if start date exists
      if (task.startDate) {
        const durationMs = task.completionDate.getTime() - task.startDate.getTime();
        task.actualDuration = Math.round(durationMs / (1000 * 60 * 60)); // Convert to hours
      }
    }

    await task.save();

    // Log the action
    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.UPDATE,
      entityType: 'Task',
      entityId: task._id,
      description: `Updated task: ${task.title}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      changes: {
        before: originalData,
        after: task.toObject()
      },
      status: 'success'
    });

    await task.populate(['equipmentId', 'createdBy', 'assignedTo']);
    res.json(task);
  } catch (error) {
    console.error('Error updating task:', error);
    res.status(500).json({ message: 'Error updating task', error: getErrorMessage(error) });
  }
};

// Assign task to user
export const assignTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { assignedTo } = req.body;

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Verify assigned user exists
    const assignedUser = await User.findById(assignedTo);
    if (!assignedUser) {
      return res.status(404).json({ message: 'Assigned user not found' });
    }

    const previousAssignee = task.assignedTo;
    task.assignedTo = assignedTo;
    await task.save();

    // Log the action
    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.TASK_ASSIGN,
      entityType: 'Task',
      entityId: task._id,
      description: `Assigned task "${task.title}" to ${assignedUser.username}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      metadata: {
        previousAssignee,
        newAssignee: assignedTo
      },
      status: 'success'
    });

    await task.populate(['equipmentId', 'createdBy', 'assignedTo']);
    res.json(task);
  } catch (error) {
    console.error('Error assigning task:', error);
    res.status(500).json({ message: 'Error assigning task', error: getErrorMessage(error) });
  }
};

// Add note to task
export const addTaskNote = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { content } = req.body;

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    task.notes.push({
      content,
      createdBy: (req as any).user?.id,
      createdAt: new Date()
    });

    await task.save();
    await task.populate('notes.createdBy', 'username email');

    res.json(task);
  } catch (error) {
    console.error('Error adding task note:', error);
    res.status(500).json({ message: 'Error adding task note', error: getErrorMessage(error) });
  }
};

// Get task statistics
export const getTaskStatistics = async (req: Request, res: Response) => {
  try {
    const { startDate, endDate, equipmentId, assignedTo } = req.query;

    const filter: any = {};
    if (startDate && endDate) {
      filter.createdAt = {
        $gte: new Date(startDate as string),
        $lte: new Date(endDate as string)
      };
    }
    if (equipmentId) filter.equipmentId = equipmentId;
    if (assignedTo) filter.assignedTo = assignedTo;

    const [
      totalTasks,
      completedTasks,
      inProgressTasks,
      openTasks,
      overdueTasks,
      averageCompletionTime
    ] = await Promise.all([
      Task.countDocuments(filter),
      Task.countDocuments({ ...filter, status: TaskStatus.COMPLETED }),
      Task.countDocuments({ ...filter, status: TaskStatus.IN_PROGRESS }),
      Task.countDocuments({ ...filter, status: TaskStatus.OPEN }),
      Task.countDocuments({
        ...filter,
        dueDate: { $lt: new Date() },
        status: { $ne: TaskStatus.COMPLETED }
      }),
      Task.aggregate([
        { $match: { ...filter, status: TaskStatus.COMPLETED, actualDuration: { $exists: true } } },
        { $group: { _id: null, avgDuration: { $avg: '$actualDuration' } } }
      ])
    ]);

    const tasksByPriority = await Task.aggregate([
      { $match: filter },
      { $group: { _id: '$priority', count: { $sum: 1 } } }
    ]);

    const tasksByType = await Task.aggregate([
      { $match: filter },
      { $group: { _id: '$type', count: { $sum: 1 } } }
    ]);

    res.json({
      totalTasks,
      completedTasks,
      inProgressTasks,
      openTasks,
      overdueTasks,
      completionRate: totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0,
      averageCompletionTime: averageCompletionTime[0]?.avgDuration || 0,
      tasksByPriority,
      tasksByType
    });
  } catch (error) {
    console.error('Error fetching task statistics:', error);
    res.status(500).json({ message: 'Error fetching task statistics', error: getErrorMessage(error) });
  }
};

// Delete task
export const deleteTask = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    await Task.findByIdAndDelete(id);

    // Log the action
    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.DELETE,
      entityType: 'Task',
      entityId: task._id,
      description: `Deleted task: ${task.title}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    console.error('Error deleting task:', error);
    res.status(500).json({ message: 'Error deleting task', error: getErrorMessage(error) });
  }
};