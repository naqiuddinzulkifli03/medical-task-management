import { Request, Response } from 'express';
import { getErrorMessage } from '../utils/errors';
import Equipment, { EquipmentStatus } from '../models/Equipment';
import AuditLog, { ActionType } from '../models/AuditLog';

// Get all maintenance schedules
export const getAllMaintenanceSchedules = async (req: Request, res: Response) => {
  try {
    const schedules = await Equipment.find({}, 'name department location serialNumber lastMaintenanceDate nextMaintenanceDate maintenanceFrequency status');
    
    res.status(200).json({
      success: true,
      count: schedules.length,
      data: schedules
    });
  } catch (error) {
    console.error('Error fetching maintenance schedules:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch maintenance schedules',
      error: getErrorMessage(error)
    });
  }
};

// Get upcoming maintenance schedules
export const getUpcomingMaintenance = async (req: Request, res: Response) => {
  try {
    // Use full-day range to avoid excluding same-day schedules due to time component
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const endOfWindow = new Date();
    endOfWindow.setMonth(endOfWindow.getMonth() + 3);
    endOfWindow.setHours(23, 59, 59, 999);
    
    const upcomingMaintenance = await Equipment.find({
      nextMaintenanceDate: {
        $gte: startOfToday,
        $lte: endOfWindow
      }
    }).sort({ nextMaintenanceDate: 1 } as Record<string, 1 | -1>);
    
    res.status(200).json({
      success: true,
      count: upcomingMaintenance.length,
      data: upcomingMaintenance
    });
  } catch (error) {
    console.error('Error fetching upcoming maintenance:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch upcoming maintenance',
      error: getErrorMessage(error)
    });
  }
};

// Schedule maintenance for equipment
export const scheduleMaintenance = async (req: Request, res: Response) => {
  try {
    const { equipmentId, maintenanceDate, notes } = req.body;
    
    if (!equipmentId || !maintenanceDate) {
      return res.status(400).json({
        success: false,
        message: 'Equipment ID and maintenance date are required'
      });
    }
    
    const equipment = await Equipment.findById(equipmentId);
    
    if (!equipment) {
      return res.status(404).json({
        success: false,
        message: 'Equipment not found'
      });
    }
    
    // Update equipment maintenance schedule
    equipment.nextMaintenanceDate = new Date(maintenanceDate);
    equipment.maintenanceNotes = notes || equipment.maintenanceNotes;
    
    await equipment.save();
    
    // Log the maintenance scheduling
    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.UPDATE,
      entityType: 'Equipment',
      entityId: equipment._id,
      description: `Maintenance scheduled for ${equipment.name} on ${new Date(maintenanceDate).toLocaleDateString()}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });
    
    res.status(200).json({
      success: true,
      message: 'Maintenance scheduled successfully',
      data: equipment
    });
  } catch (error) {
    console.error('Error scheduling maintenance:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to schedule maintenance',
      error: getErrorMessage(error)
    });
  }
};

// Complete maintenance for equipment
export const completeMaintenance = async (req: Request, res: Response) => {
  try {
    const { equipmentId, completionDate, outcome, technician, notes } = req.body;
    
    if (!equipmentId || !completionDate || !outcome) {
      return res.status(400).json({
        success: false,
        message: 'Equipment ID, completion date, and outcome are required'
      });
    }
    
    const equipment = await Equipment.findById(equipmentId);
    
    if (!equipment) {
      return res.status(404).json({
        success: false,
        message: 'Equipment not found'
      });
    }
    
    // Update equipment maintenance details
    equipment.lastMaintenanceDate = new Date(completionDate);
    
    // Calculate next maintenance date based on frequency (in months)
    const nextDate = new Date(completionDate);
    const freq = (equipment as any).maintenanceFrequency ?? 6;
    nextDate.setMonth(nextDate.getMonth() + freq);
    equipment.nextMaintenanceDate = nextDate;
    
    equipment.maintenanceNotes = notes || equipment.maintenanceNotes;
    // Map outcome to defined EquipmentStatus enums
    // successful -> operational; otherwise -> needs_repair
    equipment.status = outcome === 'successful' ? EquipmentStatus.OPERATIONAL : EquipmentStatus.NEEDS_REPAIR;
    
    await equipment.save();
    
    // Log the maintenance completion
    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.EQUIPMENT_STATUS_CHANGE,
      entityType: 'Equipment',
      entityId: equipment._id,
      description: `Maintenance completed for ${equipment.name} on ${new Date(completionDate).toLocaleDateString()} with outcome: ${outcome}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });
    
    res.status(200).json({
      success: true,
      message: 'Maintenance completed successfully',
      data: equipment
    });
  } catch (error) {
    console.error('Error completing maintenance:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to complete maintenance',
      error: getErrorMessage(error)
    });
  }
};

// Cancel scheduled maintenance (clear nextMaintenanceDate without updating history)
export const cancelMaintenanceSchedule = async (req: Request, res: Response) => {
  try {
    const equipmentId = req.params.equipmentId || req.body.equipmentId;
    if (!equipmentId) {
      return res.status(400).json({ success: false, message: 'Equipment ID is required' });
    }

    const equipment = await Equipment.findById(equipmentId);
    if (!equipment) {
      return res.status(404).json({ success: false, message: 'Equipment not found' });
    }

    equipment.nextMaintenanceDate = null as any; // clear
    await equipment.save();

    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.UPDATE,
      entityType: 'Equipment',
      entityId: equipment._id,
      description: `Canceled scheduled maintenance for ${equipment.name}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    res.status(200).json({ success: true, message: 'Scheduled maintenance canceled', data: equipment });
  } catch (error) {
    console.error('Error canceling maintenance schedule:', error);
    res.status(500).json({ success: false, message: 'Failed to cancel maintenance schedule', error: getErrorMessage(error) });
  }
};