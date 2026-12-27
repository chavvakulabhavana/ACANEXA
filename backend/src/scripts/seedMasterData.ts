import bcrypt from 'bcryptjs';
import { connectDB, closeDB, getClient } from '../config/database';
import { env } from '../config/environment';

/**
 * Idempotently seeds essential institutional master data and the initial admin account.
 * Safe to run repeatedly — never overwrites existing records or passwords.
 */
export async function seedMasterData(): Promise<void> {
  const client = await getClient();
  try {
    await client.query('BEGIN');

    // 1. Department
    await client.query(`
      INSERT INTO public.departments (department_code, department_name)
      VALUES ('CSE', 'Computer Science and Engineering')
      ON CONFLICT (department_code) DO NOTHING
    `);
    const deptRes = await client.query<{ id: string }>(
      `SELECT id::text AS id FROM public.departments WHERE department_code = 'CSE' LIMIT 1`
    );
    const deptId = deptRes.rows[0].id;

    // 2. Program
    await client.query(
      `INSERT INTO public.programs (department_id, program_code, program_name, degree, duration_years)
       VALUES ($1::bigint, 'BTECH-CSE', 'Bachelor of Technology in Computer Science and Engineering', 'B.Tech', 4)
       ON CONFLICT (program_code) DO NOTHING`,
      [deptId]
    );
    const progRes = await client.query<{ id: string }>(
      `SELECT id::text AS id FROM public.programs WHERE program_code = 'BTECH-CSE' LIMIT 1`
    );
    const progId = progRes.rows[0].id;

    // 3. Academic Batches (idempotent by batch_name + program_id)
    const batches = [
      { name: '2023-2027', start: 2023, end: 2027, sections: ['A', 'B', 'C'] },
      { name: '2024-2028', start: 2024, end: 2028, sections: ['A'] },
      { name: '2025-2029', start: 2025, end: 2029, sections: ['A'] },
      { name: '2026-2030', start: 2026, end: 2030, sections: ['A'] },
    ];

    for (const b of batches) {
      let batchId: string;
      const exBatch = await client.query<{ id: string }>(
        `SELECT id::text AS id FROM public.academic_batches WHERE program_id = $1::bigint AND batch_name = $2 LIMIT 1`,
        [progId, b.name]
      );
      if (exBatch.rows.length > 0) {
        batchId = exBatch.rows[0].id;
      } else {
        const ins = await client.query<{ id: string }>(
          `INSERT INTO public.academic_batches (program_id, batch_name, start_year, expected_completion_year)
           VALUES ($1::bigint, $2, $3, $4)
           RETURNING id::text AS id`,
          [progId, b.name, b.start, b.end]
        );
        batchId = ins.rows[0].id;
      }

      for (const sec of b.sections) {
        await client.query(
          `INSERT INTO public.sections (academic_batch_id, section_name)
           VALUES ($1::bigint, $2)
           ON CONFLICT (academic_batch_id, section_name) DO NOTHING`,
          [batchId, sec]
        );
      }
    }

    // 4. Academic Sessions
    const sessions = [
      { name: '2023-2024', start: '2023-08-01', end: '2024-07-31', active: false },
      { name: '2024-2025', start: '2024-08-01', end: '2025-07-31', active: false },
      { name: '2025-2026', start: '2025-08-01', end: '2026-07-31', active: false },
      { name: '2026-2027', start: '2026-08-01', end: '2027-07-31', active: true },
    ];
    for (const s of sessions) {
      await client.query(
        `INSERT INTO public.academic_sessions (session_name, start_date, end_date, is_active)
         VALUES ($1, $2::date, $3::date, $4)
         ON CONFLICT (session_name) DO NOTHING`,
        [s.name, s.start, s.end, s.active]
      );
    }

    // 5. Semesters (1..8)
    const semesters = [
      { num: 1, yr: 1, name: 'I B.Tech I Semester' },
      { num: 2, yr: 1, name: 'I B.Tech II Semester' },
      { num: 3, yr: 2, name: 'II B.Tech I Semester' },
      { num: 4, yr: 2, name: 'II B.Tech II Semester' },
      { num: 5, yr: 3, name: 'III B.Tech I Semester' },
      { num: 6, yr: 3, name: 'III B.Tech II Semester' },
      { num: 7, yr: 4, name: 'IV B.Tech I Semester' },
      { num: 8, yr: 4, name: 'IV B.Tech II Semester' },
    ];
    for (const sem of semesters) {
      await client.query(
        `INSERT INTO public.semesters (semester_number, year_number, semester_name)
         VALUES ($1, $2, $3)
         ON CONFLICT (semester_number) DO NOTHING`,
        [sem.num, sem.yr, sem.name]
      );
    }

    // 6. Initial Admin Account (never overwrites an existing admin user or password)
    const adminEmail = env.DEFAULT_ADMIN_EMAIL.trim().toLowerCase();
    const existingAdmin = await client.query<{ id: string }>(
      `SELECT id::text AS id FROM public.users WHERE LOWER(email) = $1 OR LOWER(username) = $1 LIMIT 1`,
      [adminEmail]
    );
    if (existingAdmin.rows.length === 0) {
      const passwordHash = await bcrypt.hash(env.DEFAULT_ADMIN_PASSWORD, 12);
      await client.query(
        `INSERT INTO public.users (username, email, password_hash, role, is_active, must_change_password)
         VALUES ($1, $1, $2, 'admin', TRUE, TRUE)`,
        [adminEmail, passwordHash]
      );
      console.log(`  [OK] Initial admin account created for ${adminEmail} (must change password on first login).`);
    } else {
      console.log(`  [SKIP] Admin account already exists for ${adminEmail} (preserved unchanged).`);
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  (async () => {
    console.log('====================================================');
    console.log('AcaNexa — Master Data & Initial Admin Seed');
    console.log('====================================================\n');
    try {
      await connectDB();
      await seedMasterData();
      console.log('\nMaster data and initial admin seed completed cleanly.\n');
    } catch (err) {
      console.error('Seed failed:', err instanceof Error ? err.message : err);
      process.exit(1);
    } finally {
      await closeDB();
    }
  })();
}
