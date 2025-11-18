import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { getErrorMessage } from '../utils/errors';
import RepairRequest from '../models/RepairRequest';
import AuditLog, { ActionType } from '../models/AuditLog';
import path from 'path';
import fs from 'fs';

// Helper function to transform document for response
const transformRepairRequest = (doc: any) => {
  const request = doc.toObject();
  return {
    id: request.requestId,
    ...request,
    _id: undefined,
    __v: undefined,
    requestId: undefined,
    // Map statusHistory.updatedBy to a clear string label if populated
    statusHistory: request.statusHistory?.map((entry: any) => {
      const u = entry?.updatedBy;
      let updatedByLabel = entry?.updatedBy;
      if (u && typeof u === 'object') {
        // Prefer role clarity for admin; otherwise show username, fallback to role/email/id
        if (u.role === 'admin') {
          updatedByLabel = 'admin';
        } else {
          updatedByLabel = u.username || u.role || u.email || String(u._id || '');
        }
      }
      return {
        ...entry,
        updatedBy: updatedByLabel,
        _id: entry?._id // keep entry _id for deletion actions
      };
    })
  };
};

// Import the User model for technician assignment
import User from '../models/User';
// NEW: Import Equipment and RepairTicket for ticket creation
import Equipment, { EquipmentStatus } from '../models/Equipment';
import RepairTicket, { TicketPriority, TicketStatus } from '../models/RepairTicket';

// Extract "Manufacturer: X" from problemDescription lines
function extractManufacturer(pd?: string): string | undefined {
  try {
    const lines = String(pd || '').split('\n');
    for (const line of lines) {
      const m = line.trim().match(/^Manufacturer:\s*(.*)$/i);
      if (m) {
        const val = (m[1] || '').trim();
        if (val) return val;
      }
    }
  } catch (_) {
    // ignore parsing errors
  }
  return undefined;
}

export const repairRequestController = {
  async createRepairRequest(req: Request, res: Response) {
    try {
      // Ensure client cannot set requestId (avoid duplicate key collisions)
      const { requestId: _ignored, ...cleanBody } = req.body;
      // Normalize origin and inventory link
      const origin = cleanBody.origin === 'inventory' ? 'inventory' : 'repair_request';
      const inventoryItemId = cleanBody.inventoryItemId && mongoose.isValidObjectId(cleanBody.inventoryItemId)
        ? new mongoose.Types.ObjectId(cleanBody.inventoryItemId)
        : undefined;

      const repairRequestData = {
        ...cleanBody,
        origin,
        inventoryItemId,
        // Ensure staff ownership aligns with authenticated account
        email: (req.user?.role === 'staff' && req.user?.email) ? req.user.email : cleanBody.email,
        reportedBy: req.user?.id || null,
        status: 'pending',
        submissionDate: new Date(),
        statusHistory: [{
          status: 'pending',
          timestamp: new Date(),
          updatedBy: req.user?.id || null,
          notes: 'Initial request submitted'
        }]
      };

      const repairRequest = new RepairRequest(repairRequestData);
      await repairRequest.save();

      // Here we would trigger notification to administrator
      // This will be implemented in the notification system

      res.status(201).json({
        success: true,
        data: transformRepairRequest(repairRequest),
        message: 'Repair request created successfully'
      });
    } catch (error) {
      // Check for duplicate key error
      if ((error as any).code === 11000) {
        const err: any = error;
        const dupFields = err?.keyValue ? Object.keys(err.keyValue) : [];
        const fieldList = dupFields.length ? dupFields.join(', ') : 'unknown field';
        console.error('Duplicate key error on RepairRequest:', {
          keyValue: err?.keyValue,
          message: err?.message
        });
        return res.status(400).json({
          success: false,
          message: dupFields.includes('requestId')
            ? 'Unexpected ID collision occurred. Please retry submitting the request.'
            : `Duplicate value for ${fieldList}. Please change the value and try again.`
        });
      }

      res.status(500).json({
        success: false,
        message: getErrorMessage(error) || 'Failed to create repair request'
      });
    }
  },
  
  async reviewRequest(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { decision, adminNotes, technicianId } = req.body;
      
      if (!['approved', 'rejected'].includes(decision)) {
        return res.status(400).json({
          success: false,
          message: 'Decision must be either "approved" or "rejected"'
        });
      }
      
      const repairRequest = await RepairRequest.findOne({ requestId: id });
      
      if (!repairRequest) {
        return res.status(404).json({
          success: false,
          message: 'Repair request not found'
        });
      }
      
      if (repairRequest.status !== 'pending') {
        return res.status(400).json({
          success: false,
          message: 'Only pending requests can be reviewed'
        });
      }
      
      // Update the request based on the decision
      const updates: any = {
        status: decision,
        adminReviewNotes: adminNotes || '',
        $push: {
          statusHistory: {
            status: decision,
            timestamp: new Date(),
            updatedBy: req.user.id,
            notes: adminNotes || `Request ${decision}`
          }
        }
      };
      
      // If approved, assign technician
      if (decision === 'approved' && technicianId) {
        // Validate technicianId format to avoid ObjectId cast errors
        if (!mongoose.Types.ObjectId.isValid(technicianId)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid technician ID format'
          });
        }

        // Verify technician exists
        const technician = await User.findById(technicianId);
        if (!technician) {
          return res.status(404).json({
            success: false,
            message: 'Technician not found'
          });
        }

        // Ensure assignedTechnician stored as ObjectId
        updates.assignedTechnician = new mongoose.Types.ObjectId(technicianId);
      }
      
      let updatedRequest = await RepairRequest.findOneAndUpdate(
        { requestId: id },
        updates,
        { new: true }
      );

      // If approved, create a RepairTicket and link it
      if (decision === 'approved' && updatedRequest) {
        // Locate equipment by serial number, or create a minimal record if missing
        let equipment = await Equipment.findOne({ serialNumber: updatedRequest.serialNumber });
        if (!equipment) {
          try {
            const parsedManufacturer = extractManufacturer(updatedRequest.problemDescription) || 'Unknown';
            equipment = await Equipment.create({
              name: updatedRequest.equipmentType || 'Unknown Equipment',
              serialNumber: updatedRequest.serialNumber,
              model: updatedRequest.modelNumber || 'Unknown Model',
              manufacturer: parsedManufacturer,
              department: updatedRequest.departmentName || 'General',
              purchaseDate: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000), // 1 year ago
              nextMaintenanceDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000), // in 6 months
              location: updatedRequest.hospitalName || 'Unknown',
              status: EquipmentStatus.NEEDS_REPAIR
            });
          } catch (e) {
            console.error('Failed to create fallback equipment for ticket:', e);
          }
        }

        if (equipment) {
          // Map urgency to ticket priority
          const urgency = String(updatedRequest.urgencyLevel || 'normal').toLowerCase();
          let priority: TicketPriority = TicketPriority.MEDIUM;
          if (urgency === 'critical') priority = TicketPriority.CRITICAL;
          else if (urgency === 'urgent') priority = TicketPriority.HIGH;
          else if (urgency === 'normal') priority = TicketPriority.LOW;

          const reportedBy = (updatedRequest.reportedBy as any) || req.user.id;
          const assignedTo = (updatedRequest.assignedTechnician as any) || null;

          const ticket = await RepairTicket.create({
            equipment: equipment._id,
            reportedBy: new mongoose.Types.ObjectId(String(reportedBy)),
            assignedTo: assignedTo ? new mongoose.Types.ObjectId(String(assignedTo)) : null,
            status: TicketStatus.PENDING,
            priority,
            description: updatedRequest.problemDescription || 'Approved repair request',
            issueType: updatedRequest.equipmentType || 'repair',
            timeline: [{
              status: 'ticket_created',
              comment: 'Ticket created from approved repair request',
              updatedBy: req.user.id
            }]
          });

          // Link ticket back to request
          updatedRequest = await RepairRequest.findOneAndUpdate(
            { requestId: id },
            { $set: { linkedTicket: ticket._id } },
            { new: true }
          );

          // Log ticket creation
          try {
            await AuditLog.create({
              user: req.user.id,
              action: ActionType.CREATE,
              entityType: 'RepairTicket',
              entityId: (ticket as any)._id,
              description: 'Repair ticket created from approved request',
              ipAddress: req.ip,
              userAgent: req.get('User-Agent') || '',
              status: 'success'
            });
          } catch (logErr) {
            console.error('Failed to log ticket creation:', logErr);
          }
        }
      }
      
      // Here we would trigger notification to staff or technician
      // This will be implemented in the notification system
      
      res.json({
        success: true,
        data: transformRepairRequest(updatedRequest),
        message: `Request ${decision} successfully`
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: getErrorMessage(error) || 'Failed to review repair request'
      });
    }
  },

  // New: staff-only list of my repair requests with pagination/sorting
  async getMyRepairRequests(req: Request, res: Response) {
    try {
      const { limit = '25', cursor, sortBy = 'updatedAt', sortOrder = 'desc', status } = req.query as any;
      const lim = Math.min(Math.max(parseInt(String(limit)) || 25, 1), 100);
      const order = String(sortOrder).toLowerCase() === 'asc' ? 1 : -1;
      const sortField = ['updatedAt', 'submissionDate', 'status', 'queueOrder'].includes(String(sortBy)) ? String(sortBy) : 'updatedAt';

      const allowedStatuses = ['pending', 'approved', 'rejected', 'in_progress', 'awaiting_parts', 'completed', 'closed'];
      let statuses = allowedStatuses;
      if (status) {
        const reqStatuses = String(status).split(',').map((s) => s.trim()).filter(Boolean);
        statuses = reqStatuses.filter((s) => allowedStatuses.includes(s));
        if (!statuses.length) statuses = allowedStatuses;
      }

      const query: any = { status: { $in: statuses } };
      if (req.user?.id) {
        query.reportedBy = new mongoose.Types.ObjectId(String(req.user.id));
      } else if (req.user?.email) {
        query.email = req.user.email;
      }

      if (cursor) {
        const d = new Date(String(cursor));
        if (!isNaN(d.getTime())) {
          query[sortField] = order === -1 ? { $lt: d } : { $gt: d };
        }
      }

      const items = await RepairRequest.find(query)
        .populate('statusHistory.updatedBy', 'username role')
        .populate('assignedTechnician', 'username email')
        .sort({ [sortField]: order } as Record<string, 1 | -1>)
        .limit(lim);

      const nextCursor = items.length === lim ? (items[items.length - 1] as any)?.[sortField] : null;

      res.json({ success: true, data: items.map(transformRepairRequest), nextCursor });
    } catch (error) {
      res.status(500).json({ success: false, message: getErrorMessage(error) || 'Failed to fetch my repair requests' });
    }
  },

  // New: resubmit a rejected request back to pending with optional notes
  async resubmitRequest(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { notes } = req.body as { notes?: string };

      const existing = await RepairRequest.findOne({ requestId: id });
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Repair request not found' });
      }
      if (existing.status !== 'rejected') {
        return res.status(400).json({ success: false, message: 'Only rejected requests can be resubmitted' });
      }
      // Only owner can resubmit
      const isOwner = (req.user?.id && String(existing.reportedBy) === String(req.user.id)) || (req.user?.email && existing.email === req.user.email);
      if (!isOwner && req.user?.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Not authorized to resubmit this request' });
      }

      const updates: any = {
        status: 'pending',
        $push: {
          statusHistory: {
            status: 'pending',
            timestamp: new Date(),
            updatedBy: req.user.id,
            notes: notes || 'Resubmitted by requester'
          }
        },
        adminReviewNotes: ''
      };

      const updated = await RepairRequest.findOneAndUpdate(
        { requestId: id },
        updates,
        { new: true }
      ).populate('statusHistory.updatedBy', 'username role')
       .populate('assignedTechnician', 'username email');

      // Log audit
      try {
        await AuditLog.create({
          user: req.user.id,
          action: ActionType.UPDATE,
          entityType: 'RepairRequest',
          entityId: (updated as any)._id,
          description: 'Request resubmitted to pending',
          ipAddress: req.ip,
          userAgent: req.get('User-Agent') || '',
          status: 'success',
          severity: 'medium',
          requestId: id,
          metadata: {
            notesProvided: Boolean(notes),
            notesLength: notes ? notes.length : 0
          },
          changes: {
            before: { status: existing.status },
            after: { status: 'pending' }
          }
        });
      } catch (logErr) {
        console.error('Failed to log resubmit action:', logErr);
      }

      res.json({ success: true, data: transformRepairRequest(updated) });
    } catch (error) {
      res.status(500).json({ success: false, message: getErrorMessage(error) || 'Failed to resubmit request' });
    }
  },

  async getAllRepairRequests(req: Request, res: Response) {
    try {
      const { limit = '25', cursor, sortBy = 'updatedAt', sortOrder = 'desc', status } = req.query as any;
      const lim = Math.min(Math.max(parseInt(String(limit)) || 25, 1), 100);
      const order = String(sortOrder).toLowerCase() === 'asc' ? 1 : -1;
      const sortField = ['updatedAt', 'submissionDate', 'status', 'queueOrder'].includes(String(sortBy)) ? String(sortBy) : 'updatedAt';

      const query: any = {};
      if (status) {
        const statuses = String(status).split(',').map(s => s.trim()).filter(Boolean);
        if (statuses.length) query.status = { $in: statuses };
      }
      if (cursor) {
        const d = new Date(String(cursor));
        if (!isNaN(d.getTime())) {
          query[sortField] = order === -1 ? { $lt: d } : { $gt: d };
        }
      }

      const repairRequests = await RepairRequest.find(query)
        .populate('statusHistory.updatedBy', 'username role')
        .populate('assignedTechnician', 'username email')
        .sort({ [sortField]: order } as Record<string, 1 | -1>)
        .limit(lim);

      const nextCursor = repairRequests.length === lim ? (repairRequests[repairRequests.length - 1] as any)?.[sortField] : null;

      res.json({
        success: true,
        data: repairRequests.map(transformRepairRequest),
        nextCursor
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: getErrorMessage(error) || 'Failed to fetch repair requests'
      });
    }
  },

  async getPendingRepairRequests(req: Request, res: Response) {
    try {
      const { limit = '25', cursor, sortBy = 'updatedAt', sortOrder = 'desc', status } = req.query as any;
      const lim = Math.min(Math.max(parseInt(String(limit)) || 25, 1), 100);
      const order = String(sortOrder).toLowerCase() === 'asc' ? 1 : -1;
      const sortField = ['updatedAt', 'submissionDate', 'status', 'queueOrder'].includes(String(sortBy)) ? String(sortBy) : 'updatedAt';

      const isStaff = req.user?.role === 'staff';
      const query: any = {};

      if (isStaff) {
        // Staff sees their own requests across statuses; optional status filter applies
        const allowedStatuses = ['pending', 'approved', 'rejected', 'in_progress', 'awaiting_parts', 'completed', 'closed'];
        let statuses = allowedStatuses;
        if (status) {
          const reqStatuses = String(status).split(',').map((s) => s.trim()).filter(Boolean);
          statuses = reqStatuses.filter((s) => allowedStatuses.includes(s));
          if (!statuses.length) statuses = allowedStatuses;
        }
        query.status = { $in: statuses };
        if (req.user?.id) {
          query.reportedBy = new mongoose.Types.ObjectId(String(req.user.id));
        } else if (req.user?.email) {
          query.email = req.user.email;
        }
      } else {
        // Non-staff sees pending only, with optional status override for admin/technician/manager via status=query
        if (status) {
          const statuses = String(status).split(',').map(s => s.trim()).filter(Boolean);
          query.status = statuses.length ? { $in: statuses } : 'pending';
        } else {
          query.status = 'pending';
        }
      }

      if (cursor) {
        const d = new Date(String(cursor));
        if (!isNaN(d.getTime())) {
          query[sortField] = order === -1 ? { $lt: d } : { $gt: d };
        }
      }

      const pendingRequests = await RepairRequest.find(query)
        .populate('statusHistory.updatedBy', 'username role')
        .populate('assignedTechnician', 'username email')
        .sort({ [sortField]: order } as Record<string, 1 | -1>)
        .limit(lim);

      const nextCursor = pendingRequests.length === lim ? (pendingRequests[pendingRequests.length - 1] as any)?.[sortField] : null;

      res.json({
        success: true,
        data: pendingRequests.map(transformRepairRequest),
        nextCursor
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: getErrorMessage(error) || 'Failed to fetch pending requests'
      });
    }
  },

  async getRepairRequest(req: Request, res: Response) {
    try {
      const repairRequest = await RepairRequest.findOne({ requestId: req.params.id })
        .populate('assignedTechnician', 'username email')
        .populate('statusHistory.updatedBy', 'username role');

      if (!repairRequest) {
        return res.status(404).json({
          success: false,
          message: 'Repair request not found'
        });
      }

      res.json({
        success: true,
        data: transformRepairRequest(repairRequest)
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: getErrorMessage(error) || 'Failed to fetch repair request'
      });
    }
  },

  async updateRepairRequest(req: Request, res: Response) {
    try {
      const repairRequest = await RepairRequest.findOneAndUpdate(
        { requestId: req.params.id },
        { $set: req.body },
        { new: true, runValidators: true }
      )
      .populate('statusHistory.updatedBy', 'username role')
      .populate('assignedTechnician', 'username email');

      if (!repairRequest) {
        return res.status(404).json({
          success: false,
          message: 'Repair request not found'
        });
      }

      res.json({
        success: true,
        data: transformRepairRequest(repairRequest),
        message: 'Repair request updated successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: getErrorMessage(error) || 'Failed to update repair request'
      });
    }
  },

  async deleteRepairRequest(req: Request, res: Response) {
    try {
      const repairRequest = await RepairRequest.findOneAndDelete({ requestId: req.params.id });

      if (!repairRequest) {
        return res.status(404).json({
          success: false,
          message: 'Repair request not found'
        });
      }

      res.json({
        success: true,
        message: 'Repair request deleted successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: getErrorMessage(error) || 'Failed to fetch repair request'
      });
    }
  },

  async updateTechnicianProgress(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { status, initialReport, notes } = req.body;
      
      // Validate the status
      const validStatuses = ['in_progress', 'awaiting_parts', 'completed'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Status must be one of: ${validStatuses.join(', ')}`
        });
      }
      
      const repairRequest = await RepairRequest.findOne({ requestId: id });
      
      if (!repairRequest) {
        return res.status(404).json({
          success: false,
          message: 'Repair request not found'
        });
      }
      
      // Only approved requests can be updated by technicians
      if (repairRequest.status !== 'approved' && !validStatuses.includes(repairRequest.status)) {
        return res.status(400).json({
          success: false,
          message: 'Only approved or in-progress requests can be updated'
        });
      }
      
      // Prepare updates
      const updates: any = {
        status,
        $push: {
          statusHistory: {
            status,
            timestamp: new Date(),
            updatedBy: req.user.id,
            notes: notes || `Status updated to ${status}`
          }
        }
      };
      
      // Add initial report if provided
      if (initialReport && status === 'in_progress') {
        updates.initialReport = initialReport;
      }
      
      const updatedRequest = await RepairRequest.findOneAndUpdate(
        { requestId: id },
        updates,
        { new: true }
      )
      .populate('statusHistory.updatedBy', 'username role')
      .populate('assignedTechnician', 'username email');

      // Sync to linked RepairTicket (create if missing)
      try {
        let ticket = updatedRequest?.linkedTicket 
          ? await RepairTicket.findById(updatedRequest.linkedTicket)
          : null;

        // If no ticket linked yet, create one now using equipment lookup
        if (!ticket) {
          let equipment = await Equipment.findOne({ serialNumber: updatedRequest?.serialNumber });
          if (!equipment && updatedRequest) {
            const parsedManufacturer = extractManufacturer(updatedRequest.problemDescription) || 'Unknown';
            equipment = await Equipment.create({
              name: updatedRequest.equipmentType || 'Unknown Equipment',
              serialNumber: updatedRequest.serialNumber,
              model: updatedRequest.modelNumber || 'Unknown Model',
              manufacturer: parsedManufacturer,
              department: updatedRequest.departmentName || 'General',
              purchaseDate: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
              nextMaintenanceDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
              location: updatedRequest.hospitalName || 'Unknown',
              status: EquipmentStatus.NEEDS_REPAIR
            });
          }
          if (equipment && updatedRequest) {
            const urgency = String(updatedRequest.urgencyLevel || 'normal').toLowerCase();
            let priority: TicketPriority = TicketPriority.MEDIUM;
            if (urgency === 'critical') priority = TicketPriority.CRITICAL;
            else if (urgency === 'urgent') priority = TicketPriority.HIGH;
            else if (urgency === 'normal') priority = TicketPriority.LOW;
            ticket = await RepairTicket.create({
              equipment: equipment._id,
              reportedBy: new mongoose.Types.ObjectId(String(updatedRequest.reportedBy || req.user.id)),
              assignedTo: updatedRequest.assignedTechnician ? new mongoose.Types.ObjectId(String(updatedRequest.assignedTechnician)) : null,
              status: TicketStatus.PENDING,
              priority,
              description: updatedRequest.problemDescription || 'Repair request synced to ticket',
              issueType: updatedRequest.equipmentType || 'repair',
              timeline: [{ status: 'ticket_created', comment: 'Ticket created via technician progress sync', updatedBy: req.user.id }]
            });
            await RepairRequest.updateOne({ requestId: id }, { $set: { linkedTicket: ticket._id } });
          }
        }

        if (ticket) {
          // Map request status to ticket status
          let ticketStatus: TicketStatus = TicketStatus.IN_PROGRESS;
          if (status === 'awaiting_parts') ticketStatus = TicketStatus.WAITING_FOR_PARTS;
          else if (status === 'completed') ticketStatus = TicketStatus.COMPLETED;
          else if (status === 'in_progress') ticketStatus = TicketStatus.IN_PROGRESS;
          
          await RepairTicket.updateOne(
            { _id: ticket._id },
            { 
              $set: { status: ticketStatus },
              $push: { timeline: { status: ticketStatus, comment: `Status updated to ${ticketStatus} via repair request`, updatedBy: req.user.id } }
            }
          );
        }
        // Log the action for technician progress update
        await AuditLog.create({
          user: req.user.id,
          action: ActionType.UPDATE,
          entityType: 'RepairRequest',
          entityId: (updatedRequest as any)._id,
          description: `Technician updated progress to ${status}`,
          ipAddress: req.ip,
          userAgent: req.get('User-Agent') || '',
          status: 'success',
          changes: {
            before: { status: repairRequest.status },
            after: { status }
          }
        });
        if (initialReport && status === 'in_progress') {
          await AuditLog.create({
            user: req.user.id,
            action: ActionType.UPDATE,
            entityType: 'RepairRequest',
            entityId: (updatedRequest as any)._id,
            description: 'Initial evaluation report added by technician',
            ipAddress: req.ip,
            userAgent: req.get('User-Agent') || '',
            status: 'success'
          });
        }
      } catch (logErr) {
        console.error('Failed to log technician progress:', logErr);
      }
      
      res.json({
        success: true,
        data: transformRepairRequest(updatedRequest),
        message: 'Repair request updated successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: getErrorMessage(error) || 'Failed to update repair request'
      });
    }
  },
  
  async generateFinalReport(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { outcome, partsReplaced, totalCost, finalNotes } = req.body;
      
      if (!outcome || typeof outcome !== 'string') {
        return res.status(400).json({
          success: false,
          message: 'Outcome is required and must be a string'
        });
      }
      
      const repairRequest = await RepairRequest.findOne({ requestId: id });
      
      if (!repairRequest) {
        return res.status(404).json({
          success: false,
          message: 'Repair request not found'
        });
      }
      
      // Prepare report and close request
      const updates: any = {
        status: 'closed',
        finalReport: finalNotes || `Final outcome: ${outcome}`,
        $push: {
          statusHistory: {
            status: 'closed',
            timestamp: new Date(),
            updatedBy: req.user.id,
            notes: finalNotes || 'Final report submitted and request closed'
          }
        }
      };
      
      const updatedRequest = await RepairRequest.findOneAndUpdate(
        { requestId: id },
        updates,
        { new: true }
      )
      .populate('statusHistory.updatedBy', 'username role')
      .populate('assignedTechnician', 'username email');

      // Sync finalization to ticket if linked
      try {
        if (updatedRequest?.linkedTicket) {
          await RepairTicket.updateOne(
            { _id: updatedRequest.linkedTicket },
            { 
              $set: { 
                status: TicketStatus.COMPLETED,
                resolution: outcome,
                closedAt: new Date(),
                cost: totalCost,
                partsUsed: partsReplaced // Assuming partsReplaced is an array of part IDs or names
              },
              $push: { timeline: { status: TicketStatus.COMPLETED, comment: 'Final report submitted and ticket closed', updatedBy: req.user.id } }
            }
          );
        }

        await AuditLog.create({
          user: req.user.id,
          action: ActionType.UPDATE,
          entityType: 'RepairRequest',
          entityId: (updatedRequest as any)._id,
          description: 'Final report generated and request closed',
          ipAddress: req.ip,
          userAgent: req.get('User-Agent') || '',
          status: 'success'
        });
      } catch (logErr) {
        console.error('Failed to log final report or sync ticket:', logErr);
      }

      res.json({
        success: true,
        data: transformRepairRequest(updatedRequest),
        message: 'Final report generated and repair request closed successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: getErrorMessage(error) || 'Failed to generate final report'
      });
    }
  },

  // Add delete status history entry
  async deleteStatusHistoryEntry(req: Request, res: Response) {
    try {
      const { id, entryId } = req.params;

      const repairRequest = await RepairRequest.findOne({ requestId: id });
      if (!repairRequest) {
        return res.status(404).json({ success: false, message: 'Repair request not found' });
      }

      const exists = (repairRequest.statusHistory || []).some((h: any) => String(h._id) === String(entryId));
      if (!exists) {
        return res.status(404).json({ success: false, message: 'History entry not found' });
      }

      // Remove the history entry
      await RepairRequest.updateOne(
        { requestId: id },
        { $pull: { statusHistory: { _id: new mongoose.Types.ObjectId(String(entryId)) } } }
      );

      // Fetch updated document
      const updated = await RepairRequest.findOne({ requestId: id })
        .populate('statusHistory.updatedBy', 'username role')
        .populate('assignedTechnician', 'username email');
        
      if (!updated) {
        return res.status(500).json({ success: false, message: 'Failed to update repair request' });
      }

      // Recompute current status from latest remaining history
      const history = (updated.statusHistory || []).slice().sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      const latest = history[0];
      if (latest && latest.status && latest.status !== updated.status) {
        updated.status = latest.status as any;
        await updated.save();
      }

      // Log the action
      await AuditLog.create({
        user: req.user.id,
        action: ActionType.DELETE,
        entityType: 'StatusHistoryEntry',
        entityId: entryId,
        description: 'Deleted status history entry',
        ipAddress: req.ip,
        userAgent: req.get('User-Agent') || '',
        status: 'success'
      });
      return res.json({ success: true, data: transformRepairRequest(updated), message: 'Progress entry deleted' });
    } catch (error) {
      res.status(500).json({ success: false, message: getErrorMessage(error) || 'Failed to delete status history entry' });
    }
  },

  // Admin: reorder queue by explicit sequence of requestIds
  async reorderQueue(req: Request, res: Response) {
    try {
      const { order } = req.body as { order?: string[] };
      if (!Array.isArray(order) || order.length === 0) {
        return res.status(400).json({ success: false, message: 'Order must be a non-empty array of requestIds' });
      }

      // Build bulk updates assigning queueOrder based on array position (1-based)
      const ops = order.map((requestId, idx) => ({
        updateOne: {
          filter: { requestId },
          update: { $set: { queueOrder: idx + 1 } }
        }
      }));

      await RepairRequest.bulkWrite(ops);

      // Return the newly ordered subset for client confirmation
      const updated = await RepairRequest.find({ requestId: { $in: order } })
        .populate('statusHistory.updatedBy', 'username role')
        .populate('assignedTechnician', 'username email')
        .sort({ queueOrder: 1 });

      res.json({ success: true, data: updated.map(transformRepairRequest) });
    } catch (error) {
      res.status(500).json({ success: false, message: getErrorMessage(error) || 'Failed to reorder queue' });
    }
  },

  // Admin-only: Upload a PDF for the repair request and store its URL
  async uploadReportPdf(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { fileName, fileBase64 } = req.body as { fileName?: string; fileBase64?: string };
      const type = String((req.query?.type as string) || '').toLowerCase();

      if (!fileBase64) {
        return res.status(400).json({ success: false, message: 'fileBase64 is required' });
      }

      const existing = await RepairRequest.findOne({ requestId: id });
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Repair request not found' });
      }

      const uploadsDir = path.resolve(__dirname, '..', '..', 'uploads');
      const reportsDir = path.join(uploadsDir, 'reports');
      if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
      if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

      const safeName = (fileName && fileName.replace(/[^a-zA-Z0-9._-]/g, '')) || `${id}-${Date.now()}.pdf`;
      const filePath = path.join(reportsDir, safeName);

      const base64Data = fileBase64.includes('base64,') ? fileBase64.split('base64,')[1] : fileBase64;
      const fileBuffer = Buffer.from(base64Data, 'base64');
      fs.writeFileSync(filePath, fileBuffer);

      const host = req.get('host');
      const protocol = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
      const publicUrl = `${protocol}://${host}/uploads/reports/${safeName}`;

      if (type === 'ier') {
        (existing as any).ierDocumentUrl = publicUrl;
        (existing as any).ierUploaded = true;
      } else {
        existing.reportPdfUrl = publicUrl;
      }
      const saved = await existing.save();

      res.json({ success: true, data: saved });
    } catch (error) {
      res.status(500).json({ success: false, message: getErrorMessage(error) || 'Failed to upload PDF' });
    }
  },
  
  async devLinkOwnership(req: Request, res: Response) {
    try {
      if (process.env.NODE_ENV === 'production') {
        return res.status(403).json({ success: false, message: 'Dev route disabled in production' });
      }
      const enableDevRoutes = process.env.ENABLE_DEV_ROUTES === 'true';
      if (!enableDevRoutes) {
        return res.status(403).json({ success: false, message: 'Enable dev routes by setting ENABLE_DEV_ROUTES=true' });
      }

      const { mode = 'by_email', identifier } = req.body as { mode?: 'by_email' | 'by_contact_person' | 'by_request_ids'; identifier?: string | string[] };
      if (!identifier) {
        return res.status(400).json({ success: false, message: 'identifier is required' });
      }

      let filter: any;
      if (mode === 'by_contact_person') {
        filter = { contactPerson: String(identifier) };
      } else if (mode === 'by_request_ids') {
        const ids = Array.isArray(identifier) ? identifier : [identifier];
        filter = { requestId: { $in: ids } };
      } else {
        filter = { email: String(identifier).toLowerCase() };
      }

      const result = await RepairRequest.updateMany(
        filter,
        { $set: { reportedBy: req.user?.id ? new mongoose.Types.ObjectId(req.user.id) : null } }
      );

      res.json({
        success: true,
        message: 'Ownership linked',
        matchedCount: (result as any).matchedCount ?? (result as any).n ?? 0,
        modifiedCount: (result as any).modifiedCount ?? (result as any).nModified ?? 0
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: getErrorMessage(error) || 'Failed to link ownership'
      });
    }
  }
};