import fs from 'fs';
import path from 'path';
import { connectDB, closeDB, getClient } from '../config/database';

/**
 * Runs all SQL migration files in backend/src/database/migrations/ in sorted order.
 * Every migration is written to be additive and idempotent (IF NOT EXISTS).
 */
export async function runMigrations(): Promise<string[]> {
  const migrationsDir = path.resolve(__dirname, '../database/migrations');
  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`Migrations directory not found: ${migrationsDir}`);
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  const client = await getClient();
  const applied: string[] = [];

  try {
    for (const file of files) {
      const fullPath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(fullPath, 'utf-8');
      await client.query(sql);
      applied.push(file);
      console.log(`  [OK] Migration verified/applied: ${file}`);
    }
  } finally {
    client.release();
  }

  return applied;
}

if (require.main === module) {
  (async () => {
    console.log('====================================================');
    console.log('AcaNexa — PostgreSQL Migration Runner');
    console.log('====================================================\n');
    try {
      await connectDB();
      const applied = await runMigrations();
      console.log(`\nAll ${applied.length} migration file(s) applied/verified successfully.\n`);
    } catch (err) {
      console.error('Migration failed:', err instanceof Error ? err.message : err);
      process.exit(1);
    } finally {
      await closeDB();
    }
  })();
}
