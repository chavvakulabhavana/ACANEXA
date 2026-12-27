import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { studentSelfService } from '../services/studentSelfService.service';
import { ApiResponse } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';

export const studentSelfServiceController = {
  getMyDashboard: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await studentSelfService.getMyDashboard(req.user);
      res.status(200).json(ApiResponse.success(data, 'Student self-service dashboard retrieved.'));
    } catch (error) {
      next(error);
    }
  },

  getMyProfile: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await studentSelfService.getMyProfile(req.user);
      res.status(200).json(ApiResponse.success(data, 'Student profile retrieved.'));
    } catch (error) {
      next(error);
    }
  },

  updateMyProfile: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await studentSelfService.updateMyProfile(req.user, req.body);
      res.status(200).json(ApiResponse.success(data, 'Your profile has been updated successfully.'));
    } catch (error) {
      next(error);
    }
  },

  uploadMyPhoto: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await studentSelfService.uploadMyPhoto(req.user, req.file);
      res.status(200).json(ApiResponse.success(data, 'Profile photograph updated successfully.'));
    } catch (error) {
      next(error);
    }
  },

  createCorrectionRequest: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await studentSelfService.createCorrectionRequest(req.user, req.body);
      res.status(201).json(ApiResponse.success(data, 'Correction request submitted for admin approval.'));
    } catch (error) {
      next(error);
    }
  },

  listMyCorrectionRequests: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await studentSelfService.listMyCorrectionRequests(req.user);
      res.status(200).json(ApiResponse.success(data, 'Correction requests retrieved.'));
    } catch (error) {
      next(error);
    }
  },

  listMyAuditLogs: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await studentSelfService.listMyAuditLogs(req.user);
      res.status(200).json(ApiResponse.success(data, 'Profile audit history retrieved.'));
    } catch (error) {
      next(error);
    }
  },

  listMyNotifications: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await studentSelfService.listMyNotifications(req.user);
      res.status(200).json(ApiResponse.success(data, 'Notifications retrieved.'));
    } catch (error) {
      next(error);
    }
  },

  // Admin endpoints
  adminListCorrectionRequests: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const data = await studentSelfService.listAllCorrectionRequests(status);
      res.status(200).json(ApiResponse.success(data, 'Correction requests retrieved.'));
    } catch (error) {
      next(error);
    }
  },

  adminReviewCorrectionRequest: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const requestId = Number(req.params.id);
      if (isNaN(requestId) || requestId <= 0) throw ApiError.badRequest('Invalid correction request ID.');
      const { decision, reviewerNotes } = req.body;
      const data = await studentSelfService.reviewCorrectionRequest(req.user, requestId, decision, reviewerNotes);
      res.status(200).json(ApiResponse.success(data, `Correction request ${String(decision).toLowerCase()}.`));
    } catch (error) {
      next(error);
    }
  },

  adminGetStudentAuditLogs: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const data = await studentSelfService.getStudentAuditLogs(id);
      res.status(200).json(ApiResponse.success(data, 'Student profile audit logs retrieved.'));
    } catch (error) {
      next(error);
    }
  },
};
