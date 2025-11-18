import { Request, Response } from 'express';
import InventoryItem, { InventoryItemDocument } from '../models/InventoryItem';
import { getErrorMessage } from '../utils/errors';
import AuditLog, { ActionType } from '../models/AuditLog';

export const listInventory = async (req: Request, res: Response) => {
  try {
    const items = await InventoryItem.find().sort({ code: 1 } as Record<string, 1 | -1>);

    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.READ,
      entityType: 'Inventory',
      description: 'Viewed inventory list',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success',
      metadata: { sort: 'code', total: items.length }
    });

    res.status(200).json({ success: true, data: items });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch inventory', error: getErrorMessage(error) });
  }
};

export const getInventoryItem = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const item = await InventoryItem.findById(id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.READ,
      entityType: 'Inventory',
      entityId: item._id,
      description: `Viewed inventory item: ${item.name || item.code}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    res.status(200).json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch item', error: getErrorMessage(error) });
  }
};

export const createInventoryItem = async (req: Request, res: Response) => {
  try {
    const { code, name, category, quantity, status, lastChecked, serialNumber, pic, manufacturer, accessories } = req.body;
    if (!code || !name || !category) {
      return res.status(400).json({ success: false, message: 'code, name and category are required' });
    }
    const existing = await InventoryItem.findOne({ code });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Item code already exists' });
    }

    const normalizedAccessories = Array.isArray(accessories)
      ? accessories
      : (typeof accessories === 'string' ? accessories.split(',').map((s: string) => s.trim()).filter(Boolean) : undefined);

    const item = await InventoryItem.create({
      code,
      name,
      category,
      quantity: quantity ?? 0,
      status,
      lastChecked,
      serialNumber,
      pic,
      manufacturer,
      accessories: normalizedAccessories
    });

    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.CREATE,
      entityType: 'Inventory',
      entityId: item._id,
      description: `Created inventory item: ${name} (${code})`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    res.status(201).json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create item', error: getErrorMessage(error) });
  }
};

export const updateInventoryItem = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updates: Partial<InventoryItemDocument> = req.body;
    updates.lastChecked = updates.lastChecked ? new Date(updates.lastChecked as any) : new Date();

    const before = await InventoryItem.findById(id);
    if (!before) return res.status(404).json({ success: false, message: 'Item not found' });

    // Normalize accessories if provided as string
    const acc = (updates as any).accessories;
    if (typeof acc === 'string') {
      (updates as any).accessories = acc.split(',').map((s: string) => s.trim()).filter(Boolean);
    }

    const item = await InventoryItem.findByIdAndUpdate(id, updates, { new: true });

    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.UPDATE,
      entityType: 'Inventory',
      entityId: (item as any)._id,
      description: `Updated inventory item: ${(item as any).name || (item as any).code}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success',
      changes: { before: before.toObject(), after: (item as any).toObject() }
    });

    res.status(200).json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update item', error: getErrorMessage(error) });
  }
};

export const deleteInventoryItem = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const item = await InventoryItem.findByIdAndDelete(id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    await AuditLog.create({
      user: (req as any).user?.id,
      action: ActionType.DELETE,
      entityType: 'Inventory',
      entityId: item._id,
      description: `Deleted inventory item: ${item.name || item.code}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    res.status(200).json({ success: true, message: 'Item deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete item', error: getErrorMessage(error) });
  }
};