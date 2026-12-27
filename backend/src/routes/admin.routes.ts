import { Router } from 'express';
import * as adminController from '../controllers/admin.controller';
import { studentSelfServiceController } from '../controllers/studentSelfService.controller';
import { accountProvisioningController } from '../controllers/accountProvisioning.controller';
import { facultyPortfolioController } from '../controllers/facultyPortfolio.controller';
import { adminAcademicService } from '../services/adminAcademic.service';
import { authenticate } from '../middleware/auth';
import { AuthRequest } from '../middleware/auth';
import { ApiResponse } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import { authorize } from '../middleware/roleGuard';
import { uploadExcel } from '../middleware/upload';

const router = Router();

// Apply auth and admin-role checks to all routes
router.use(authenticate);
router.use(authorize('admin'));

router.get('/dashboard', adminController.getDashboard);

// Faculty management
router.post('/faculty', adminController.createFaculty);
router.put('/faculty/:id', adminController.updateFaculty);
router.patch('/faculty/:id/toggle', adminController.toggleFaculty);
router.get('/faculty', adminController.getAllFaculty);

// Student management
router.post('/students/upload', uploadExcel('file'), adminController.uploadStudents);
router.get('/students', adminController.getStudents);
router.get('/students/search/:hallTicket', adminController.searchStudent);

// Marks upload
router.post('/marks/upload', uploadExcel('file'), adminController.uploadMarks);

// Subject management
router.get('/subjects/filters', adminController.getSubjectFilterOptions);
router.post('/subjects', adminController.createSubject);
router.get('/subjects', adminController.getSubjects);
router.put('/subjects/:id', adminController.updateSubject);
router.delete('/subjects/:id', adminController.deleteSubject);

// Assignments
router.post('/assignments', adminController.createAssignment);
router.get('/assignments', adminController.getAssignments);
router.delete('/assignments/:id', adminController.deleteAssignment);

// Analytics
router.get('/analytics', adminController.getAnalytics);

// Backup and Restore system
router.get('/backup', adminController.backupDb);
router.post('/restore', uploadExcel('file'), adminController.restoreDb);
router.get('/upload-history', adminController.getUploadHistory);
router.get('/audit-logs', adminController.getAuditLogs);

// Student Profile Correction Requests & Audit Logs
router.get('/correction-requests', studentSelfServiceController.adminListCorrectionRequests);
router.patch('/correction-requests/:id', studentSelfServiceController.adminReviewCorrectionRequest);
router.get('/students/:id/audit-logs', studentSelfServiceController.adminGetStudentAuditLogs);
router.put('/students/:id/academic-details', async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) throw ApiError.unauthorized();
    const result = await adminAcademicService.updateStudentAcademicDetails(
      req.user,
      req.params.id,
      req.body
    );
    res.status(200).json(ApiResponse.success(result, 'Student academic details updated successfully.'));
  } catch (error) {
    next(error);
  }
});

// Scalable Dynamic Student Account Provisioning
router.get('/accounts/summary', accountProvisioningController.getSummary);
router.get('/accounts', accountProvisioningController.listAccounts);
router.post('/accounts/provision', accountProvisioningController.provisionBatch);
router.patch('/accounts/:userId/status', accountProvisioningController.toggleStatus);
router.get('/accounts/logs', accountProvisioningController.getLogs);

// Admin / HOD Review of Faculty Self-Service Certificates & Achievements
router.get('/faculty-portfolio/certificates', facultyPortfolioController.adminListCertificates);
router.patch('/faculty-portfolio/certificates/:id', facultyPortfolioController.adminReviewCertificate);
router.get('/faculty-portfolio/certificates/:id/file', facultyPortfolioController.adminGetCertificateFile);
router.get('/faculty-portfolio/achievements', facultyPortfolioController.adminListAchievements);
router.patch('/faculty-portfolio/achievements/:id', facultyPortfolioController.adminReviewAchievement);
router.get('/faculty-portfolio/achievements/:id/file', facultyPortfolioController.adminGetAchievementFile);

export default router;
