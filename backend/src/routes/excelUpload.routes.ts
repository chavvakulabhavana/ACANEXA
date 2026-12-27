import { Router } from 'express';
import { excelUploadController } from '../controllers/excelUpload.controller';
import { uploadExcel } from '../middleware/upload';
import { authenticate } from '../middleware/auth';
import { authorize } from '../middleware/roleGuard';

const router = Router();

// Apply authentication and admin role check to all Excel upload and import endpoints
router.use(authenticate);
router.use(authorize('admin'));

// Preview uploaded spreadsheet & stage in-memory with secure token
router.post('/preview', uploadExcel('file'), excelUploadController.previewUpload);

// Confirm and execute atomic transactional database import for staged token
router.post('/import', excelUploadController.confirmImport);

// Universal Dynamic Excel Import endpoints
router.get('/universal/schemas', excelUploadController.getUniversalSchemas);
router.post('/universal/inspect', uploadExcel('file'), excelUploadController.universalInspect);
router.post('/universal/inspect-sheet', excelUploadController.universalInspectSheet);
router.post('/universal/preview', excelUploadController.universalPreview);
router.post('/universal/import', excelUploadController.universalImport);

// Audit history & downloadable CSV error report
router.get('/history', excelUploadController.getUploadHistory);
router.get('/history/:id/errors', excelUploadController.downloadErrorReport);

export default router;

