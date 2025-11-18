import { Request, Response } from 'express';
import Equipment from '../models/Equipment';
import { getErrorMessage } from '../utils/errors';

export const listEquipment = async (req: Request, res: Response) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const filters: any = {};
    if (req.query.department) filters.department = String(req.query.department);
    if (req.query.status) filters.status = String(req.query.status);
    if (req.query.manufacturer) filters.manufacturer = String(req.query.manufacturer);
    if (req.query.search) {
      const q = String(req.query.search);
      filters.$or = [
        { name: new RegExp(q, 'i') },
        { serialNumber: new RegExp(q, 'i') },
        { model: new RegExp(q, 'i') },
        { manufacturer: new RegExp(q, 'i') },
        { department: new RegExp(q, 'i') }
      ];
    }

    const [data, totalItems] = await Promise.all([
      Equipment.find(filters).skip(skip).limit(limit).sort({ updatedAt: -1 }),
      Equipment.countDocuments(filters)
    ]);

    const totalPages = Math.max(1, Math.ceil(totalItems / limit));

    res.status(200).json({
      data,
      currentPage: page,
      totalPages,
      totalItems,
      itemsPerPage: limit
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to list equipment', error: getErrorMessage(error) });
  }
};

export const getEquipment = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const eq = await Equipment.findById(id);
    if (!eq) return res.status(404).json({ success: false, message: 'Equipment not found' });
    res.status(200).json({ success: true, data: eq });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to get equipment', error: getErrorMessage(error) });
  }
};

export const createEquipment = async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    // Basic validation and sane defaults for required fields
    const payload = {
      name: body.name || 'Unnamed Equipment',
      serialNumber: body.serialNumber || `SN-${Date.now()}`,
      model: body.model || 'Unknown Model',
      manufacturer: body.manufacturer || 'Unknown',
      department: body.department || 'General',
      purchaseDate: body.purchaseDate ? new Date(body.purchaseDate) : new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
      nextMaintenanceDate: body.nextMaintenanceDate ? new Date(body.nextMaintenanceDate) : new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
      location: body.location || 'Warehouse',
      specifications: body.specifications || {}
    };

    const created = await Equipment.create(payload as any);
    res.status(201).json({ success: true, data: created });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create equipment', error: getErrorMessage(error) });
  }
};

export const updateEquipment = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updates = req.body || {};
    const updated = await Equipment.findByIdAndUpdate(id, updates, { new: true });
    if (!updated) return res.status(404).json({ success: false, message: 'Equipment not found' });
    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update equipment', error: getErrorMessage(error) });
  }
};

export const deleteEquipment = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const deleted = await Equipment.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Equipment not found' });
    res.status(200).json({ success: true, data: deleted });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete equipment', error: getErrorMessage(error) });
  }
};

export const getManufacturers = async (_req: Request, res: Response) => {
  try {
    const manufacturers = await Equipment.distinct('manufacturer');
    res.status(200).json({ success: true, data: manufacturers });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to get manufacturers', error: getErrorMessage(error) });
  }
};

export const searchEquipment = async (req: Request, res: Response) => {
  try {
    const q = String(req.query.q || '').trim();
    const results = q
      ? await Equipment.find({ $text: { $search: q } }).limit(50)
      : await Equipment.find().limit(50);
    res.status(200).json({ success: true, data: results });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to search equipment', error: getErrorMessage(error) });
  }
};