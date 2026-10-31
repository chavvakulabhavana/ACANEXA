import { query, connectDB, closeDB } from '../config/database';
import { getSqliteDB } from '../config/sqliteDatabase';
import { logger } from '../utils/logger';

async function migrateLegacyCompat() {
  await connectDB();
  logger.info('Starting PostgreSQL legacy compatibility migration...');

  // 1. Compatibility columns on students
  logger.info('Updating students table with compatibility columns...');
  await query(`ALTER TABLE students ADD COLUMN IF NOT EXISTS isactive INTEGER DEFAULT 1;`);
  
  // Check if generated columns already exist
  const studentColsRes = await query(`
    SELECT column_name FROM information_schema.columns WHERE table_name = 'students';
  `);
  const studentCols = new Set(studentColsRes.rows.map((r: any) => r.column_name));

  if (!studentCols.has('hallticketnumber')) {
    await query(`ALTER TABLE students ADD COLUMN hallticketnumber VARCHAR(50) GENERATED ALWAYS AS (hall_ticket_number) STORED;`);
  }
  if (!studentCols.has('name')) {
    await query(`ALTER TABLE students ADD COLUMN name VARCHAR(255) GENERATED ALWAYS AS (full_name) STORED;`);
  }
  if (!studentCols.has('mobile')) {
    await query(`ALTER TABLE students ADD COLUMN mobile VARCHAR(50) GENERATED ALWAYS AS (phone_number) STORED;`);
  }
  if (!studentCols.has('section')) {
    await query(`ALTER TABLE students ADD COLUMN section VARCHAR(50) DEFAULT 'A';`);
  }
  if (!studentCols.has('year')) {
    await query(`ALTER TABLE students ADD COLUMN year INTEGER DEFAULT 2;`);
  }

  // 2. Compatibility columns on subjects
  logger.info('Updating subjects table with compatibility columns...');
  await query(`ALTER TABLE subjects ADD COLUMN IF NOT EXISTS isactive INTEGER DEFAULT 1;`);
  
  const subjectColsRes = await query(`
    SELECT column_name FROM information_schema.columns WHERE table_name = 'subjects';
  `);
  const subjectCols = new Set(subjectColsRes.rows.map((r: any) => r.column_name));

  if (!subjectCols.has('subjectcode')) {
    await query(`ALTER TABLE subjects ADD COLUMN subjectcode VARCHAR(50) GENERATED ALWAYS AS (subject_code) STORED;`);
  }
  if (!subjectCols.has('subjectname')) {
    await query(`ALTER TABLE subjects ADD COLUMN subjectname VARCHAR(255) GENERATED ALWAYS AS (subject_name) STORED;`);
  }
  if (!subjectCols.has('department')) {
    await query(`ALTER TABLE subjects ADD COLUMN department VARCHAR(50) DEFAULT 'CSE';`);
  }
  if (!subjectCols.has('semester')) {
    await query(`ALTER TABLE subjects ADD COLUMN semester VARCHAR(50) DEFAULT '';`);
  }
  if (!subjectCols.has('credits')) {
    await query(`ALTER TABLE subjects ADD COLUMN credits INTEGER DEFAULT 4;`);
  }

  // 3. Compatibility on users
  logger.info('Updating users table with isactive...');
  await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS isactive INTEGER DEFAULT 1;`);
  await query(`UPDATE users SET isactive = CASE WHEN is_active THEN 1 ELSE 0 END;`);

  // 4. Create faculty table in PostgreSQL
  logger.info('Creating faculty table in PostgreSQL...');
  await query(`
    CREATE TABLE IF NOT EXISTS faculty (
      id SERIAL PRIMARY KEY,
      userid BIGINT NOT NULL,
      facultyid VARCHAR(50) UNIQUE NOT NULL,
      name VARCHAR(150) NOT NULL,
      email VARCHAR(150) NOT NULL,
      phone VARCHAR(50) DEFAULT '',
      designation VARCHAR(100) DEFAULT '',
      qualification VARCHAR(100) DEFAULT '',
      isactive INTEGER DEFAULT 1,
      createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 5. Create faculty_assignments table in PostgreSQL
  logger.info('Creating faculty_assignments table in PostgreSQL...');
  await query(`
    CREATE TABLE IF NOT EXISTS faculty_assignments (
      id SERIAL PRIMARY KEY,
      facultyid INTEGER NOT NULL,
      subjectid INTEGER NOT NULL,
      section VARCHAR(50) NOT NULL,
      semester VARCHAR(50) NOT NULL,
      createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 6. Create upload_history table in PostgreSQL
  logger.info('Creating upload_history table in PostgreSQL...');
  await query(`
    CREATE TABLE IF NOT EXISTS upload_history (
      id SERIAL PRIMARY KEY,
      uploadedby BIGINT NOT NULL,
      filename VARCHAR(255) NOT NULL,
      semester VARCHAR(50) DEFAULT '',
      year VARCHAR(50) DEFAULT '',
      recordsimported INTEGER DEFAULT 0,
      status VARCHAR(50) DEFAULT 'Success',
      uploadedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 7. Migrate data from SQLite into PostgreSQL
  const sdb = await getSqliteDB();

  // Migrate faculty
  const sFaculty = await sdb.all('SELECT * FROM faculty');
  for (const f of sFaculty) {
    const existing = await query('SELECT id FROM faculty WHERE facultyid = $1', [f.facultyId]);
    if (existing.rows.length === 0) {
      await query(
        `INSERT INTO faculty (userid, facultyid, name, email, phone, designation, qualification, isactive)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [f.userId, f.facultyId, f.name, f.email, f.phone || '', f.designation || '', f.qualification || '', f.isActive ?? 1]
      );
      logger.info(`Migrated faculty: ${f.name} (${f.facultyId})`);
    }
  }

  // Migrate upload_history
  const sUploads = await sdb.all('SELECT * FROM upload_history');
  for (const u of sUploads) {
    const existing = await query('SELECT id FROM upload_history WHERE id = $1', [u.id]);
    if (existing.rows.length === 0) {
      await query(
        `INSERT INTO upload_history (id, uploadedby, filename, semester, year, recordsimported, status, uploadedat)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [u.id, u.uploadedBy, u.fileName, u.semester || '', u.year || '', u.recordsImported || 0, u.status || 'Success', u.uploadedAt || new Date().toISOString()]
      );
    }
  }
  // Reset sequence for upload_history
  await query(`SELECT setval('upload_history_id_seq', (SELECT COALESCE(MAX(id), 1) FROM upload_history));`);

  logger.info('✅ PostgreSQL legacy compatibility migration completed successfully!');
  await closeDB();
}

migrateLegacyCompat().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
