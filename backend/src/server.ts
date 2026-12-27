import http from 'http';
import app from './app';
import { closeDB, connectDB, query } from './config/database';
import { env } from './config/environment';
import { logger } from './utils/logger';

let server: http.Server | null = null;
let isShuttingDown = false;

const shutdown = async (signal: string) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.info(`${signal} received. Starting graceful shutdown...`);

  const forceExitTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out. Forcing exit.');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((err) => (err ? reject(err) : resolve()));
      });
      logger.info('HTTP server closed.');
    }
    await closeDB();
    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown:', error);
    process.exit(1);
  }
};

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection:', reason);
});
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  void shutdown('UNCAUGHT_EXCEPTION');
});

const startServer = async () => {
  try {
    // Connect to database pool
    await connectDB();

    // Run a safe test query to verify connectivity
    const testResult = await query('SELECT current_database(), current_user, version()');
    const dbName = testResult.rows[0]?.current_database;
    logger.info(`PostgreSQL connected successfully to database "${dbName}".`);

    // Start Express server
    const port = Number(env.PORT) || 5000;
    server = app.listen(port, () => {
      logger.info(`Server running on port ${port} under ${env.NODE_ENV} mode.`);
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    logger.error(`Server startup failed: ${message}`);
    await closeDB();
    process.exit(1);
  }
};

// Start application
void startServer();
