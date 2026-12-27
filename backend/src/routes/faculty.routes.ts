import { Router } from 'express';
import * as facultyController from '../controllers/faculty.controller';
import { facultyPortfolioController } from '../controllers/facultyPortfolio.controller';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/roleGuard';
import { uploadSingle } from '../middleware/upload';

const router = Router();

// Apply authentication to all routes, authorize faculty or admin roles
router.use(authenticate);
router.use(authorize('faculty', 'admin'));

// ── Faculty Self-Service Portfolio (STRICTLY authenticated faculty owner only) ──
router.get('/self/summary', authorize('faculty'), facultyPortfolioController.getSelfSummary);
router.get('/self/notifications', authorize('faculty'), facultyPortfolioController.listSelfNotifications);
router.patch('/self/notifications/:id/read', authorize('faculty'), facultyPortfolioController.markNotificationRead);

router.get('/self/certificates', authorize('faculty'), facultyPortfolioController.listMyCertificates);
router.post('/self/certificates', authorize('faculty'), uploadSingle('file'), facultyPortfolioController.createCertificate);
router.put('/self/certificates/:id', authorize('faculty'), uploadSingle('file'), facultyPortfolioController.updateMyCertificate);
router.delete('/self/certificates/:id', authorize('faculty'), facultyPortfolioController.deleteMyCertificate);
router.get('/self/certificates/:id/file', authorize('faculty'), facultyPortfolioController.getMyCertificateFile);

router.get('/self/achievements', authorize('faculty'), facultyPortfolioController.listMyAchievements);
router.post('/self/achievements', authorize('faculty'), uploadSingle('file'), facultyPortfolioController.createAchievement);
router.put('/self/achievements/:id', authorize('faculty'), uploadSingle('file'), facultyPortfolioController.updateMyAchievement);
router.delete('/self/achievements/:id', authorize('faculty'), facultyPortfolioController.deleteMyAchievement);
router.get('/self/achievements/:id/file', authorize('faculty'), facultyPortfolioController.getMyAchievementFile);

router.get('/dashboard', facultyController.getDashboard);
router.get('/students', facultyController.getStudents);
router.get('/students/search/:hallTicket', facultyController.searchStudent);
router.get('/students/:hallTicket/profile', facultyController.getStudentProfile);

// Attendance marking
router.post('/attendance', facultyController.markAttendance);
router.put('/attendance/:id', facultyController.updateAttendance);
router.get('/attendance/marking', facultyController.getAttendanceForMarking);

// Certificates review
router.get('/certificates/pending', facultyController.getPendingCertificates);
router.patch('/certificates/:id', facultyController.reviewCertificate);

// Achievements review
router.get('/achievements/pending', facultyController.getPendingAchievements);
router.patch('/achievements/:id', facultyController.reviewAchievement);

// Analytics
router.get('/analytics', facultyController.getAnalytics);

export default router;
