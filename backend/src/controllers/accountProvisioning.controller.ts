import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { accountProvisioningService } from '../services/accountProvisioning.service';
import { ApiResponse } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';

export const accountProvisioningController = {
  getSummary: async (_req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const summary = await accountProvisioningService.getSummary();
      res.status(200).json(ApiResponse.success(summary, 'Account provisioning summary retrieved.'));
    } catch (error) {
      next(error);
    }
  },

  listAccounts: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await accountProvisioningService.listAccounts({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        filter: typeof req.query.filter === 'string' ? (req.query.filter as any) : 'all',
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 25,
      });
      res.status(200).json(ApiResponse.success(data, 'Student accounts retrieved.'));
    } catch (error) {
      next(error);
    }
  },

  provisionBatch: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const batchSize = req.body?.batchSize ? Number(req.body.batchSize) : 200;
      const studentIds = Array.isArray(req.body?.studentIds) ? req.body.studentIds : undefined;
      if (isNaN(batchSize) || batchSize < 1 || batchSize > 5000) {
        throw ApiError.badRequest('batchSize must be between 1 and 5000.');
      }

      const result = await accountProvisioningService.provisionBulk({
        mode: 'BULK_ADMIN',
        batchSize,
        studentIds,
        triggeredByUserId: Number(req.user.id) || undefined,
        triggeredByName: req.user.username || 'admin',
        includeCredentials: true,
      });

      res.status(200).json(
        ApiResponse.success(
          result,
          `Provisioned ${result.createdCount} account(s) (${result.skippedCount} skipped, ${result.remainingWithoutAccount} remaining).`
        )
      );
    } catch (error) {
      next(error);
    }
  },

  toggleStatus: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = Number(req.params.userId);
      if (isNaN(userId) || userId <= 0) throw ApiError.badRequest('Invalid userId.');
      if (typeof req.body?.isActive !== 'boolean') {
        throw ApiError.badRequest('isActive boolean is required.');
      }
      const updated = await accountProvisioningService.toggleAccountStatus(userId, req.body.isActive);
      res.status(200).json(ApiResponse.success(updated, 'Student account status updated.'));
    } catch (error) {
      next(error);
    }
  },

  getLogs: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const limit = req.query.limit ? Number(req.query.limit) : 50;
      const logs = await accountProvisioningService.getProvisioningLogs(limit);
      res.status(200).json(ApiResponse.success(logs, 'Provisioning logs retrieved.'));
    } catch (error) {
      next(error);
    }
  },
};
