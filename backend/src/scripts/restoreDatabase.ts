import fs from 'fs';
import path from 'path';
import { connectDB, closeDB, getClient } from '../config/database';
import { logger } from '../utils/logger';

async function restore() {
  console.log('====================================================');
  console.log('AcaNexa — Automated Database Restore Script');
  console.log('====================================================\n');

  const dumpPath = path.resolve(__dirname, '../database/campus360_postgres.sql');
  if (!fs.existsSync(dumpPath)) {
    console.error(`❌ SQL dump file not found at: ${dumpPath}`);
    process.exit(1);
  }

  console.log(`Reading SQL dump from: ${dumpPath}...`);
  const sql = fs.readFileSync(dumpPath, 'utf-8');
  console.log(`Loaded SQL dump (${(sql.length / 1024).toFixed(1)} KB). Connecting to PostgreSQL...`);

  await connectDB();
  const client = await getClient();

  try {
    console.log('Executing database restore script. This may take a few seconds...');
    const startTime = Date.now();
    await client.query(sql);
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\n🎉 Database restored successfully in ${duration}s!`);
    console.log('All 20 tables and initial seed data are now ready.\n');
  } catch (error) {
    console.error('❌ Error executing database restore:');
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  } finally {
    client.release();
    await closeDB();
  }
}

restore();
