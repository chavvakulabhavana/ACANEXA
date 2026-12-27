import express from 'express';
import cors from 'cors';
import { env } from './config/environment';
import { query } from './config/database';
import { isCloudinaryConfigured } from './config/cloudinary';
import { errorHandler } from './middleware/errorHandler';
import { securityHeaders, createRateLimiter } from './middleware/security';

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

app.disable('x-powered-by');
if (env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security headers
app.use(securityHeaders);

// Express configuration middlewares
app.use(cors({
  origin: (origin, callback) => {
    // allow requests with no origin (like mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    if (
      origin === env.FRONTEND_URL ||
      (env.NODE_ENV !== 'production' &&
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
    ) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
}));

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// Global API rate limiter (generous baseline; auth login has stricter limiter)
const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 300,
  message: 'Too many requests. Please slow down and try again shortly.',
});
app.use('/api', apiRateLimiter);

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

// Liveness health check
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'campus360-backend',
    environment: env.NODE_ENV,
    cloudinary: isCloudinaryConfigured() ? 'configured' : 'disabled',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// Readiness check (verifies PostgreSQL connectivity)
app.get('/health/ready', async (_req, res) => {
  try {
    await query('SELECT 1');
    res.status(200).json({
      status: 'ready',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      status: 'not_ready',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }
});

// 404 handler for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found.',
    errors: [],
  });
});

// Global central error handler middleware (should be last)
app.use(errorHandler);

export default app;
