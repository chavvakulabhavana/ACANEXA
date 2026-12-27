import { Router } from 'express';
import { studentManagementController } from '../controllers/studentManagement.controller';
import { resultManagementController } from '../controllers/resultManagement.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/roleGuard';

const router = Router();

// Student Directory & Management Endpoints (PostgreSQL, strict RBAC)
router.get('/', authenticate, authorize('admin', 'faculty'), studentManagementController.getStudents);
router.get('/status/counts', authenticate, authorize('admin', 'faculty'), studentManagementController.getDataStatus);
router.get('/:hallTicket/results', authenticate, resultManagementController.getStudentResults);
router.get('/:id', authenticate, studentManagementController.getStudentById);

export default router;

