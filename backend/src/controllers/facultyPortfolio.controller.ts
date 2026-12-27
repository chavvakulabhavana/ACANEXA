import fs from 'fs';
import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { facultyPortfolioService } from '../services/facultyPortfolio.service';
import { ApiResponse } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';

async function streamResolvedFile(
  res: Response,
  fileMeta: Awaited<ReturnType<typeof facultyPortfolioService.resolveFileForAccess>>,
  download: boolean
): Promise<void> {
  if (fileMeta.provider === 'cloudinary' && fileMeta.url) {
    res.redirect(fileMeta.url);
    return;
  }
  const disposition = download ? 'attachment' : 'inline';
  res.setHeader('Content-Type', fileMeta.mimeType);
  res.setHeader('Content-Disposition', `${disposition}; filename="${fileMeta.fileName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  fs.createReadStream(fileMeta.absolutePath!).pipe(res);
}

export const facultyPortfolioController = {
  // ── Faculty Self-Service ────────────────────────────────────────────────
  getSelfSummary: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await facultyPortfolioService.getSelfSummary(req.user);
      res.status(200).json(ApiResponse.success(data, 'Faculty portfolio summary fetched.'));
    } catch (err) {
      next(err);
    }
  },

  listSelfNotifications: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await facultyPortfolioService.listSelfNotifications(req.user);
      res.status(200).json(ApiResponse.success(data, 'Notifications fetched.'));
    } catch (err) {
      next(err);
    }
  },

  markNotificationRead: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await facultyPortfolioService.markNotificationRead(req.user, req.params.id);
      res.status(200).json(ApiResponse.success(data, 'Notification marked as read.'));
    } catch (err) {
      next(err);
    }
  },

  listMyCertificates: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await facultyPortfolioService.listMyCertificates(req.user, {
        search: req.query.search ? String(req.query.search) : undefined,
        category: req.query.category ? String(req.query.category) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
      });
      res.status(200).json(ApiResponse.success(data, 'Faculty certificates fetched.'));
    } catch (err) {
      next(err);
    }
  },

  createCertificate: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await facultyPortfolioService.createCertificate(req.user, req.body, req.file);
      res.status(201).json(ApiResponse.created(data, 'Certificate submitted for verification.'));
    } catch (err) {
      next(err);
    }
  },

  updateMyCertificate: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await facultyPortfolioService.updateMyCertificate(req.user, req.params.id, req.body, req.file);
      res.status(200).json(ApiResponse.success(data, 'Certificate updated successfully.'));
    } catch (err) {
      next(err);
    }
  },

  deleteMyCertificate: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await facultyPortfolioService.deleteMyCertificate(req.user, req.params.id);
      res.status(200).json(ApiResponse.success(data, 'Certificate deleted successfully.'));
    } catch (err) {
      next(err);
    }
  },

  getMyCertificateFile: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const meta = await facultyPortfolioService.resolveFileForAccess(req.user, 'certificates', req.params.id, false);
      await streamResolvedFile(res, meta, req.query.download === '1');
    } catch (err) {
      next(err);
    }
  },

  listMyAchievements: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await facultyPortfolioService.listMyAchievements(req.user, {
        search: req.query.search ? String(req.query.search) : undefined,
        category: req.query.category ? String(req.query.category) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
      });
      res.status(200).json(ApiResponse.success(data, 'Faculty achievements fetched.'));
    } catch (err) {
      next(err);
    }
  },

  createAchievement: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await facultyPortfolioService.createAchievement(req.user, req.body, req.file);
      res.status(201).json(ApiResponse.created(data, 'Achievement submitted for verification.'));
    } catch (err) {
      next(err);
    }
  },

  updateMyAchievement: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await facultyPortfolioService.updateMyAchievement(req.user, req.params.id, req.body, req.file);
      res.status(200).json(ApiResponse.success(data, 'Achievement updated successfully.'));
    } catch (err) {
      next(err);
    }
  },

  deleteMyAchievement: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await facultyPortfolioService.deleteMyAchievement(req.user, req.params.id);
      res.status(200).json(ApiResponse.success(data, 'Achievement deleted successfully.'));
    } catch (err) {
      next(err);
    }
  },

  getMyAchievementFile: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const meta = await facultyPortfolioService.resolveFileForAccess(req.user, 'achievements', req.params.id, false);
      await streamResolvedFile(res, meta, req.query.download === '1');
    } catch (err) {
      next(err);
    }
  },

  // ── Admin / HOD Review Endpoints ────────────────────────────────────────
  adminListCertificates: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const data = await facultyPortfolioService.adminListCertificates({
        status: req.query.status ? String(req.query.status) : undefined,
        category: req.query.category ? String(req.query.category) : undefined,
        search: req.query.search ? String(req.query.search) : undefined,
      });
      res.status(200).json(ApiResponse.success(data, 'Faculty certificates fetched for review.'));
    } catch (err) {
      next(err);
    }
  },

  adminReviewCertificate: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await facultyPortfolioService.adminReviewCertificate(req.user, req.params.id, req.body);
      res.status(200).json(ApiResponse.success(data, `Certificate ${data.status} successfully.`));
    } catch (err) {
      next(err);
    }
  },

  adminGetCertificateFile: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const meta = await facultyPortfolioService.resolveFileForAccess(req.user, 'certificates', req.params.id, true);
      await streamResolvedFile(res, meta, req.query.download === '1');
    } catch (err) {
      next(err);
    }
  },

  adminListAchievements: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const data = await facultyPortfolioService.adminListAchievements({
        status: req.query.status ? String(req.query.status) : undefined,
        category: req.query.category ? String(req.query.category) : undefined,
        search: req.query.search ? String(req.query.search) : undefined,
      });
      res.status(200).json(ApiResponse.success(data, 'Faculty achievements fetched for review.'));
    } catch (err) {
      next(err);
    }
  },

  adminReviewAchievement: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const data = await facultyPortfolioService.adminReviewAchievement(req.user, req.params.id, req.body);
      res.status(200).json(ApiResponse.success(data, `Achievement ${data.status} successfully.`));
    } catch (err) {
      next(err);
    }
  },

  adminGetAchievementFile: async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      const meta = await facultyPortfolioService.resolveFileForAccess(req.user, 'achievements', req.params.id, true);
      await streamResolvedFile(res, meta, req.query.download === '1');
    } catch (err) {
      next(err);
    }
  },
};
