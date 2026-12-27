import fs from 'fs';
import path from 'path';
import { connectDB, closeDB, query } from '../config/database';
import { runMigrations } from './runMigrations';
import { seedMasterData } from './seedMasterData';

/**
 * Safe, idempotent clean initialization for AcaNexa:
 * 1. If the database is empty (0 public tables), creates the full schema from campus360_clean_schema.sql.
 * 2. Runs all additive SQL migrations (001..007) in order.
 * 3. Seeds essential master data & the initial admin account from backend/.env (never overwrites existing records).
 */
async function initClean() {
  console.log('===========================================================');
  console.log('AcaNexa — Clean Database Initialization');
  console.log('===========================================================\n');

  const schemaPath = path.resolve(__dirname, '../database/campus360_clean_schema.sql');
  if (!fs.existsSync(schemaPath)) {
    console.error(`Clean schema file not found at: ${schemaPath}`);
    process.exit(1);
  }

  await connectDB();
  try {
    const startTime = Date.now();
    const tblRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM pg_tables WHERE schemaname = 'public'`
    );
    const existingTables = Number(tblRes.rows[0]?.count || 0);

    if (existingTables === 0) {
      console.log('Empty database detected. Applying clean schema-only definition...');
      const sql = fs.readFileSync(schemaPath, 'utf-8');
      await query(sql);
      console.log('  [OK] Base schema created.');
    } else {
      console.log(`Detected ${existingTables} existing public table(s). Skipping base schema dump to preserve data.`);
    }

    console.log('\nVerifying/applying SQL migrations...');
    await runMigrations();

    console.log('\nSeeding essential master data & initial admin account...');
    await seedMasterData();

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\nAcaNexa database initialization complete in ${duration}s!\n`);
  } catch (error) {
    console.error('Error initializing database:', error instanceof Error ? error.message : error);
    process.exit(1);
  } finally {
    await closeDB();
  }
}

initClean();
