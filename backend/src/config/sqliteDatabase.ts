import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import path from 'path';
import { env } from './environment';

let sqliteDbInstance: Database | null = null;

/** Absolute path for the legacy SQLite store used by the backup feature. */
export const getSqliteDBPath = (): string => {
  const configuredPath = env.SQLITE_DB_PATH;
  if (path.isAbsolute(configuredPath)) {
    return configuredPath;
  }

  // `__dirname` is `src/config` during development and `dist/config` after
  // compilation. Two levels up is the backend root in either case, so the
  // legacy database path remains stable for both `npm run dev` and `npm start`.
  const backendRoot = path.resolve(__dirname, '..', '..');
  return path.resolve(backendRoot, 'src', 'database', configuredPath);
};

/**
 * Provides access to the legacy SQLite database (campus360.db)
 * for user authentication and legacy records during the migration phase.
 */
export const getSqliteDB = async (): Promise<Database> => {
  if (!sqliteDbInstance) {
    sqliteDbInstance = await open({
      filename: getSqliteDBPath(),
      driver: sqlite3.Database,
    });
  }
  return sqliteDbInstance;
};

/**
 * Close SQLite database connection if open.
 */
export const closeSqliteDB = async (): Promise<void> => {
  if (sqliteDbInstance) {
    await sqliteDbInstance.close();
    sqliteDbInstance = null;
  }
};
