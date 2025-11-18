import { Request, Response } from 'express';
import IER from '../models/IER';
import RepairRequest from '../models/RepairRequest';

export const ierController = {
  async createIER(req: Request, res: Response) {
    try {
      const ierData = req.body;
      
      // Validate if repair request exists (match on requestId)
      const repairRequest = await RepairRequest.findOne({ requestId: ierData.requestId });
      if (!repairRequest) {
        return res.status(404).json({
          success: false,
          message: 'Repair request not found'
        });
      }

      // Create new IER
      const ier = new IER(ierData);
      await ier.save();

      // Update repair request status and append status history with IER marker
      await RepairRequest.findOneAndUpdate(
        { requestId: ierData.requestId },
        {
          $set: { status: 'in_progress' },
          $push: {
            statusHistory: {
              status: 'IER',
              timestamp: new Date(),
              updatedBy: (req as any).user?.id || 'admin',
              notes: 'Admin proceeded to IER'
            }
          }
        }
      );

      return res.status(201).json({
        success: true,
        message: 'IER created successfully',
        data: ier
      });
    } catch (error) {
      console.error('Error creating IER:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to create IER'
      });
    }
  },

  async getIER(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const ier = await IER.findOne({ requestId: id });

      if (!ier) {
        return res.status(404).json({
          success: false,
          message: 'IER not found'
        });
      }

      return res.status(200).json({
        success: true,
        data: ier
      });
    } catch (error) {
      console.error('Error fetching IER:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch IER'
      });
    }
  },

  async updateIER(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const updateData = req.body;

      const ier = await IER.findOneAndUpdate(
        { requestId: id },
        { $set: updateData },
        { new: true, runValidators: true }
      );

      if (!ier) {
        return res.status(404).json({
          success: false,
          message: 'IER not found'
        });
      }

      return res.status(200).json({
        success: true,
        message: 'IER updated successfully',
        data: ier
      });
    } catch (error) {
      console.error('Error updating IER:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update IER'
      });
    }
  },

  async getAllIERs(req: Request, res: Response) {
    try {
  const iers = await IER.find().sort({ createdAt: -1 } as Record<string, 1 | -1>);
      return res.status(200).json({
        success: true,
        data: iers
      });
    } catch (error) {
      console.error('Error fetching IERs:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch IERs'
      });
    }
  }
};