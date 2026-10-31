import express from 'express';
import cors from 'cors';
import { env } from './config/environment';
import { errorHandler } from './middleware/errorHandler';

// Import routers
import authRouter from './routes/auth.routes';
import adminRouter from './routes/admin.routes';
import facultyRouter from './routes/faculty.routes';
import studentRouter from './routes/student.routes';
import notificationRouter from './routes/notification.routes';
import academicStructureRouter from './routes/academicStructure.routes';
import studentDirectoryRouter from './routes/studentDirectory.routes';
import pgSubjectExamRouter from './routes/pgSubjectExam.routes';
import excelUploadRouter from './routes/excelUpload.routes';
import pgAnalyticsRouter from './routes/pgAnalytics.routes';

const app = express();

// Express configuration middlewares
app.use(cors({
  origin: (origin, callback) => {
    // allow requests with no origin (like mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    if (
      origin === env.FRONTEND_URL ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Mounting API routes
app.use('/api', academicStructureRouter);
app.use('/api', pgSubjectExamRouter);
app.use('/api/academic', academicStructureRouter);
app.use('/api/academic', pgSubjectExamRouter);
app.use('/api/students', studentDirectoryRouter);
app.use('/api/analytics', pgAnalyticsRouter);
app.use('/api/excel-upload', excelUploadRouter);
app.use('/api/excel', excelUploadRouter);
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api/faculty', facultyRouter);
app.use('/api/student', studentRouter);
app.use('/api/notifications', notificationRouter);

// Base route for health check
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'campus360-backend' });
});

// Global central error handler middleware (should be last)
app.use(errorHandler);

export default app;
