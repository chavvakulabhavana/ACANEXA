import { Request, Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth';
import { studentManagementService } from '../services/studentManagement.service';
import { resolveAuthenticatedStudent } from '../services/studentSelfService.service';
import { ApiResponse } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';

export const studentManagementController = {
  getStudents: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await studentManagementService.getStudents(req.query);
      res.status(200).json(ApiResponse.success(result, 'Students retrieved successfully'));
    } catch (error) {
      next(error);
    }
  },

  getStudentById: async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const student = await studentManagementService.getStudentProfile(id, req.user?.role);

      // Strict ownership guard: students can NEVER access another student's profile
      if (req.user?.role === 'student') {
        const self = await resolveAuthenticatedStudent(req.user);
        if (String(student.id) !== String(self.id) && student.hallTicketNumber.toUpperCase() !== self.hallTicketNumber.toUpperCase()) {
          throw ApiError.forbidden('Access denied. Students can only access their own profile.');
        }
      }

      res.status(200).json(ApiResponse.success(student, 'Student profile retrieved successfully'));
    } catch (error) {
      next(error);
    }
  },

  getDataStatus: async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await studentManagementService.getDatabaseCounts();
      res.status(200).json(ApiResponse.success(counts, 'Data counts retrieved successfully'));
    } catch (error) {
      next(error);
    }
  },
};
