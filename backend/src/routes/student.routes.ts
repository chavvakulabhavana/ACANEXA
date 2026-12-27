import { Router } from 'express';
import * as studentController from '../controllers/student.controller';
import { studentSelfServiceController } from '../controllers/studentSelfService.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/roleGuard';
import { uploadSingle } from '../middleware/upload';

const router = Router();

// Apply auth and student role check to all student routes
router.use(authenticate);
router.use(authorize('student'));

router.get('/dashboard', studentController.getDashboard);
router.get('/profile', studentController.getProfile);
router.get('/marks', studentController.getMarks);
router.get('/attendance', studentController.getAttendance);

// Student Self-Service Portal (PostgreSQL, strict session identity)
router.get('/self/dashboard', studentSelfServiceController.getMyDashboard);
router.get('/self/profile', studentSelfServiceController.getMyProfile);
router.put('/self/profile', studentSelfServiceController.updateMyProfile);
router.post('/self/photo', uploadSingle('file'), studentSelfServiceController.uploadMyPhoto);
router.get('/self/correction-requests', studentSelfServiceController.listMyCorrectionRequests);
router.post('/self/correction-requests', studentSelfServiceController.createCorrectionRequest);
router.get('/self/audit-logs', studentSelfServiceController.listMyAuditLogs);
router.get('/self/notifications', studentSelfServiceController.listMyNotifications);

// Certificates
router.post('/certificates', uploadSingle('file'), studentController.uploadCertificate);
router.get('/certificates', studentController.getCertificates);

// Achievements
router.post('/achievements', uploadSingle('file'), studentController.uploadAchievement);
router.get('/achievements', studentController.getAchievements);

export default router;
