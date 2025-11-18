import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Equipment, { EquipmentStatus } from '../models/Equipment';
import RepairRequest, { RequestStatus, UrgencyLevel } from '../models/RepairRequest';
import Task, { TaskPriority, TaskStatus, TaskType } from '../models/Task';
import User, { UserRole } from '../models/User';
import { getErrorMessage } from '../utils/errors';

export const seedMinimal = async (req: Request, res: Response) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ success: false, message: 'Seeding disabled in production' });
    }

    const { fresh = true } = (req.body || {}) as { fresh?: boolean };

    // Optionally clear collections
    if (fresh) {
      await Promise.all([
        Equipment.deleteMany({}),
        RepairRequest.deleteMany({}),
        Task.deleteMany({})
      ]);
    }

    // Ensure baseline users exist
    const ensureUser = async (username: string, email: string, role: UserRole) => {
      const existing = await User.findOne({ email });
      if (existing) return existing;
      const user = new User({ username, email, password: 'demo123', role, isActive: true });
      await user.save();
      return user;
    };

    const adminUser = await ensureUser('seed_admin', 'seed_admin@demo.local', UserRole.ADMIN);
    const techUser = await ensureUser('seed_tech', 'seed_tech@demo.local', UserRole.TECHNICIAN);
    const staffUser = await ensureUser('seed_staff', 'seed_staff@demo.local', UserRole.STAFF);

    // Create equipment (XRAY)
    const equipment = new Equipment({
      name: 'X-Ray Machine',
      serialNumber: 'XR-2000-0001',
      model: 'XR-2000',
      manufacturer: 'AcmeMedical',
      department: 'Radiology',
      purchaseDate: new Date('2022-01-15'),
      lastMaintenanceDate: null,
      nextMaintenanceDate: new Date(Date.now() + 45 * 24 * 3600 * 1000),
      maintenanceNotes: 'Initial seeded equipment',
      status: EquipmentStatus.NEEDS_REPAIR,
      location: 'Radiology Wing',
      specifications: { voltage: '220V' }
    });
    await equipment.save();

    // Create equipment (ENDOSCOPY)
    const equipment2 = new Equipment({
      name: 'Endoscopy Unit',
      serialNumber: 'EN-002-0001',
      model: 'EN-002',
      manufacturer: 'MedScope',
      department: 'Endoscopy',
      purchaseDate: new Date('2023-03-01'),
      lastMaintenanceDate: new Date('2025-08-10'),
      nextMaintenanceDate: new Date(Date.now() + 60 * 24 * 3600 * 1000),
      maintenanceNotes: 'Routine endoscopy check scheduled',
      status: EquipmentStatus.OPERATIONAL,
      location: 'Endoscopy Suite',
      specifications: { hd: true }
    });
    await equipment2.save();

    // Create equipment (MRI)
    const equipment3 = new Equipment({
      name: 'MRI Scanner',
      serialNumber: 'MRI-3000-0001',
      model: 'Magneto 3T',
      manufacturer: 'Siemens Healthineers',
      department: 'Radiology',
      purchaseDate: new Date('2021-06-20'),
      lastMaintenanceDate: new Date('2025-07-15'),
      nextMaintenanceDate: new Date(Date.now() + 30 * 24 * 3600 * 1000),
      maintenanceNotes: 'Quarterly calibration due',
      status: EquipmentStatus.OPERATIONAL,
      location: 'Radiology - Suite A',
      specifications: { fieldStrength: '3T' }
    });
    await equipment3.save();

    // Create equipment (CT Scanner)
    const equipment4 = new Equipment({
      name: 'CT Scanner',
      serialNumber: 'CT-640-0001',
      model: 'Aquilion 64',
      manufacturer: 'Canon Medical',
      department: 'Radiology',
      purchaseDate: new Date('2020-11-05'),
      lastMaintenanceDate: new Date('2025-06-01'),
      nextMaintenanceDate: new Date(Date.now() + 75 * 24 * 3600 * 1000),
      maintenanceNotes: 'Full system check scheduled',
      status: EquipmentStatus.OPERATIONAL,
      location: 'Radiology - Suite B',
      specifications: { slices: '64' }
    });
    await equipment4.save();

    // Create repair request for XRAY (as staff)
    const rr = new RepairRequest({
      hospitalName: 'City Hospital',
      departmentName: 'Radiology',
      contactPerson: 'Alice',
      contactNumber: '555-1111',
      email: 'radiology@cityhospital.local',
      equipmentType: 'xray',
      modelNumber: 'XR-2000',
      serialNumber: 'XR-2000-0001',
      problemDescription: 'Intermittent error during exposure',
      urgencyLevel: UrgencyLevel.URGENT,
      incidentDate: new Date(Date.now() - 2 * 24 * 3600 * 1000),
      status: RequestStatus.PENDING,
      submissionDate: new Date(),
      statusHistory: [{
        status: RequestStatus.PENDING,
        timestamp: new Date(),
        notes: 'Initial request submitted',
        updatedBy: staffUser._id
      }]
    });
    await rr.save();

    // Create repair request for ENDOSCOPY (as staff, approved state)
    const rr2 = new RepairRequest({
      hospitalName: 'City Hospital',
      departmentName: 'Endoscopy',
      contactPerson: 'Bob',
      contactNumber: '555-2222',
      email: 'endoscopy@cityhospital.local',
      equipmentType: 'endoscopy',
      modelNumber: 'EN-002',
      serialNumber: 'EN-002-0001',
      problemDescription: 'Light source flicker',
      urgencyLevel: UrgencyLevel.NORMAL,
      incidentDate: new Date(Date.now() - 1 * 24 * 3600 * 1000),
      status: RequestStatus.APPROVED,
      submissionDate: new Date(),
      statusHistory: [{
        status: RequestStatus.PENDING,
        timestamp: new Date(),
        notes: 'Initial request submitted',
        updatedBy: staffUser._id
      }, {
        status: RequestStatus.APPROVED,
        timestamp: new Date(),
        updatedBy: adminUser._id,
        notes: 'Request approved'
      }]
    });
    await rr2.save();

    // Approve and assign technician (by admin) for XRAY
    rr.status = RequestStatus.APPROVED;
    rr.adminReviewNotes = 'Approved for technician work';
    rr.assignedTechnician = techUser._id as mongoose.Types.ObjectId;
    rr.statusHistory.push({
      status: RequestStatus.APPROVED,
      timestamp: new Date(),
      updatedBy: adminUser._id,
      notes: 'Approved by admin and technician assigned'
    } as any);
    await rr.save();

    // Technician progress to in_progress then completed for XRAY
    rr.status = RequestStatus.IN_PROGRESS;
    rr.initialReport = 'Diagnosing power supply issues';
    rr.statusHistory.push({
      status: RequestStatus.IN_PROGRESS,
      timestamp: new Date(),
      updatedBy: techUser._id,
      notes: 'Technician started work'
    } as any);
    await rr.save();

    rr.status = RequestStatus.COMPLETED;
    rr.statusHistory.push({
      status: RequestStatus.COMPLETED,
      timestamp: new Date(),
      updatedBy: techUser._id,
      notes: 'Replaced capacitor, calibrated system'
    } as any);
    await rr.save();

    // Final report and close XRAY
    rr.status = RequestStatus.CLOSED;
    rr.finalReport = 'Unit restored to operational state; test OK.';
    rr.statusHistory.push({
      status: RequestStatus.CLOSED,
      timestamp: new Date(),
      updatedBy: adminUser._id,
      notes: 'Final report generated and request closed'
    } as any);
    await rr.save();

    // Create a task linked to XRAY equipment and mark completed
    const task = new Task({
      title: 'Fix X-Ray error',
      description: 'Investigate intermittent exposure issue',
      type: TaskType.REPAIR,
      status: TaskStatus.OPEN,
      priority: TaskPriority.HIGH,
      equipmentId: equipment._id,
      createdBy: adminUser._id,
      assignedTo: techUser._id,
      scheduledDate: new Date(Date.now() + 24 * 3600 * 1000)
    });
    await task.save();
    task.status = TaskStatus.COMPLETED;
    task.actualDuration = 4;
    await task.save();

    return res.status(201).json({
      success: true,
      message: 'Minimal dataset seeded',
      data: {
        equipment: { id: equipment._id, serialNumber: equipment.serialNumber },
        equipment2: { id: equipment2._id, serialNumber: equipment2.serialNumber },
        equipment3: { id: equipment3._id, serialNumber: equipment3.serialNumber },
        equipment4: { id: equipment4._id, serialNumber: equipment4.serialNumber },
        repairRequest: { id: rr.requestId, status: rr.status },
        repairRequest2: { id: rr2.requestId, status: rr2.status },
        task: { id: task._id, status: task.status }
      }
    });
  } catch (error) {
    console.error('Dev seed error:', error);
    return res.status(500).json({ success: false, message: 'Failed to seed minimal dataset', error: getErrorMessage(error) });
  }
};