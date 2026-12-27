import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { getClient, query } from '../config/database';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';

const PASSWORD_ALPHABET_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const PASSWORD_ALPHABET_LOWER = 'abcdefghijkmnopqrstuvwxyz';
const PASSWORD_ALPHABET_DIGIT = '23456789';
const PASSWORD_ALPHABET_SYM = '@#$%&*!';
const ALL_CHARS =
  PASSWORD_ALPHABET_UPPER +
  PASSWORD_ALPHABET_LOWER +
  PASSWORD_ALPHABET_DIGIT +
  PASSWORD_ALPHABET_SYM;

/**
 * Generates a cryptographically secure 12-character temporary password
 * guaranteed to include uppercase, lowercase, digit, and symbol characters.
 */
export function generateTemporaryPassword(length: number = 12): string {
  const bytes = crypto.randomBytes(Math.max(12, length));
  const chars: string[] = [
    PASSWORD_ALPHABET_UPPER[bytes[0] % PASSWORD_ALPHABET_UPPER.length],
    PASSWORD_ALPHABET_LOWER[bytes[1] % PASSWORD_ALPHABET_LOWER.length],
    PASSWORD_ALPHABET_DIGIT[bytes[2] % PASSWORD_ALPHABET_DIGIT.length],
    PASSWORD_ALPHABET_SYM[bytes[3] % PASSWORD_ALPHABET_SYM.length],
  ];
  for (let i = 4; i < length; i++) {
    chars.push(ALL_CHARS[bytes[i] % ALL_CHARS.length]);
  }
  // Fisher-Yates shuffle using random bytes
  for (let i = chars.length - 1; i > 0; i--) {
    const j = bytes[i % bytes.length] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export interface ProvisionedCredential {
  studentId: string;
  hallTicketNumber: string;
  fullName: string;
  username: string;
  temporaryPassword: string;
}

export interface ProvisionBatchResult {
  logId: string;
  mode: string;
  requestedCount: number;
  createdCount: number;
  skippedCount: number;
  failedCount: number;
  durationMs: number;
  remainingWithoutAccount: number;
  credentials: ProvisionedCredential[];
  errors: Array<{ studentId: string; hallTicketNumber: string; reason: string }>;
}

interface CandidateStudent {
  id: string;
  hall_ticket_number: string;
  full_name: string;
  email: string | null;
}

const HASH_CONCURRENCY = 20;
const CHUNK_SIZE = 500;

async function hashBatch(
  items: Array<{ candidate: CandidateStudent; tempPassword: string; emailToStore: string | null }>,
  cost: number = 10
) {
  const out: Array<{
    studentId: string;
    hallTicketNumber: string;
    fullName: string;
    username: string;
    email: string | null;
    passwordHash: string;
    tempPassword: string;
  }> = [];

  for (let i = 0; i < items.length; i += HASH_CONCURRENCY) {
    const slice = items.slice(i, i + HASH_CONCURRENCY);
    const hashed = await Promise.all(
      slice.map(async (item) => {
        const passwordHash = await bcrypt.hash(item.tempPassword, cost);
        return {
          studentId: item.candidate.id,
          hallTicketNumber: item.candidate.hall_ticket_number,
          fullName: item.candidate.full_name,
          username: item.candidate.hall_ticket_number.trim().toLowerCase(),
          email: item.emailToStore,
          passwordHash,
          tempPassword: item.tempPassword,
        };
      })
    );
    out.push(...hashed);
  }
  return out;
}

export const accountProvisioningService = {
  /**
   * Real-time dynamic summary metrics (zero hardcoded counts or limits).
   */
  getSummary: async () => {
    const [countsRes, provStatsRes] = await Promise.all([
      query<{
        total_students: string;
        total_student_accounts: string;
        students_without_accounts: string;
        active_accounts: string;
        inactive_accounts: string;
        must_change_password: string;
      }>(`
        SELECT
          (SELECT COUNT(*) FROM students)::text AS total_students,
          (SELECT COUNT(*) FROM users WHERE role = 'student')::text AS total_student_accounts,
          (SELECT COUNT(*) FROM students s
            WHERE NOT EXISTS (
              SELECT 1 FROM users u
              WHERE u.student_id = s.id OR LOWER(u.username) = LOWER(s.hall_ticket_number)
            )
          )::text AS students_without_accounts,
          (SELECT COUNT(*) FROM users WHERE role = 'student' AND is_active = TRUE)::text AS active_accounts,
          (SELECT COUNT(*) FROM users WHERE role = 'student' AND is_active = FALSE)::text AS inactive_accounts,
          (SELECT COUNT(*) FROM users WHERE role = 'student' AND must_change_password = TRUE)::text AS must_change_password
      `),
      query<{ total_runs: string; failed_items: string }>(`
        SELECT
          COUNT(*)::text AS total_runs,
          COALESCE(SUM(failed_count), 0)::text AS failed_items
        FROM account_provisioning_logs
      `),
    ]);

    const c = countsRes.rows[0];
    const p = provStatsRes.rows[0];
    return {
      totalStudents: Number(c.total_students || 0),
      totalStudentAccounts: Number(c.total_student_accounts || 0),
      studentsWithoutAccounts: Number(c.students_without_accounts || 0),
      activeAccounts: Number(c.active_accounts || 0),
      inactiveAccounts: Number(c.inactive_accounts || 0),
      mustChangePasswordCount: Number(c.must_change_password || 0),
      totalProvisioningRuns: Number(p.total_runs || 0),
      totalFailedProvisioning: Number(p.failed_items || 0),
    };
  },

  /**
   * Paginated, searchable listing of students and their login account status.
   */
  listAccounts: async (params: {
    search?: string;
    filter?: 'all' | 'provisioned' | 'missing' | 'active' | 'inactive' | 'must_change_password';
    page?: number;
    limit?: number;
  }) => {
    const page = Math.max(1, Number(params.page || 1));
    const limit = Math.min(100, Math.max(1, Number(params.limit || 25)));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (params.search && params.search.trim()) {
      values.push(`%${params.search.trim()}%`);
      conditions.push(`(s.hall_ticket_number ILIKE $${idx} OR s.full_name ILIKE $${idx} OR COALESCE(s.email, '') ILIKE $${idx})`);
      idx++;
    }

    switch (params.filter) {
      case 'provisioned':
        conditions.push('u.id IS NOT NULL');
        break;
      case 'missing':
        conditions.push('u.id IS NULL');
        break;
      case 'active':
        conditions.push('u.id IS NOT NULL AND u.is_active = TRUE');
        break;
      case 'inactive':
        conditions.push('u.id IS NOT NULL AND u.is_active = FALSE');
        break;
      case 'must_change_password':
        conditions.push('u.id IS NOT NULL AND u.must_change_password = TRUE');
        break;
      default:
        break;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const baseFrom = `
      FROM students s
      LEFT JOIN users u ON (u.student_id = s.id OR (u.student_id IS NULL AND LOWER(u.username) = LOWER(s.hall_ticket_number)))
      ${whereClause}
    `;

    const [countRes, rowsRes] = await Promise.all([
      query<{ total: string }>(`SELECT COUNT(DISTINCT s.id)::text AS total ${baseFrom}`, values),
      query(
        `SELECT
           s.id::text AS "studentId",
           s.hall_ticket_number AS "hallTicketNumber",
           s.full_name AS "fullName",
           s.email AS "studentEmail",
           u.id::text AS "userId",
           u.username,
           u.is_active AS "isActive",
           u.must_change_password AS "mustChangePassword",
           u.account_provisioned_at::text AS "provisionedAt",
           u.password_changed_at::text AS "passwordChangedAt"
         ${baseFrom}
         ORDER BY s.id ASC
         LIMIT $${idx} OFFSET $${idx + 1}`,
        [...values, limit, offset]
      ),
    ]);

    const total = Number(countRes.rows[0]?.total || 0);
    return {
      items: rowsRes.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: total > 0 ? Math.ceil(total / limit) : 0,
      },
    };
  },

  /**
   * Bulk, retry-safe, concurrency-safe student account provisioning.
   * Uses a single UNNEST INSERT per chunk (no N+1 queries).
   * Never overwrites existing accounts or passwords.
   */
  provisionBulk: async (options: {
    mode?: 'BULK_ADMIN' | 'EXCEL_IMPORT';
    batchSize?: number;
    studentIds?: Array<string | number>;
    triggeredByUserId?: number;
    triggeredByName?: string;
    includeCredentials?: boolean;
    bcryptCost?: number;
  }): Promise<ProvisionBatchResult> => {
    const startMs = Date.now();
    const mode = options.mode || 'BULK_ADMIN';
    const cost = options.bcryptCost ?? 10;
    const includeCredentials = options.includeCredentials !== false;
    const maxBatch = Math.min(20000, Math.max(1, Number(options.batchSize || 200)));

    const client = await getClient();
    const credentials: ProvisionedCredential[] = [];
    const errors: Array<{ studentId: string; hallTicketNumber: string; reason: string }> = [];
    let createdCount = 0;
    let skippedCount = 0;
    let requestedCount = 0;

    try {
      await client.query('BEGIN');

      // 1. Select eligible students missing an account (single bulk query with row locking to prevent races)
      let candidatesRes;
      if (options.studentIds && options.studentIds.length > 0) {
        const ids = options.studentIds.map((x) => String(x)).filter((x) => /^\d+$/.test(x));
        if (ids.length === 0) {
          await client.query('COMMIT');
          return {
            logId: '0',
            mode,
            requestedCount: 0,
            createdCount: 0,
            skippedCount: 0,
            failedCount: 0,
            durationMs: Date.now() - startMs,
            remainingWithoutAccount: 0,
            credentials: [],
            errors: [],
          };
        }
        candidatesRes = await client.query<CandidateStudent>(
          `SELECT s.id::text AS id, s.hall_ticket_number, s.full_name, s.email
           FROM students s
           WHERE s.id = ANY($1::bigint[])
             AND NOT EXISTS (
               SELECT 1 FROM users u
               WHERE u.student_id = s.id OR LOWER(u.username) = LOWER(s.hall_ticket_number)
             )
           ORDER BY s.id ASC
           FOR UPDATE SKIP LOCKED`,
          [ids]
        );
        skippedCount = ids.length - candidatesRes.rows.length;
      } else {
        candidatesRes = await client.query<CandidateStudent>(
          `SELECT s.id::text AS id, s.hall_ticket_number, s.full_name, s.email
           FROM students s
           WHERE NOT EXISTS (
             SELECT 1 FROM users u
             WHERE u.student_id = s.id OR LOWER(u.username) = LOWER(s.hall_ticket_number)
           )
           ORDER BY s.id ASC
           LIMIT $1
           FOR UPDATE SKIP LOCKED`,
          [maxBatch]
        );
      }

      const candidates = candidatesRes.rows;
      requestedCount = candidates.length + skippedCount;

      if (candidates.length > 0) {
        // 2. Preload existing lowercase emails once to avoid unique-email collisions during bulk insert
        const candidateEmails = Array.from(
          new Set(
            candidates
              .map((c) => (c.email ? c.email.trim().toLowerCase() : ''))
              .filter(Boolean)
          )
        );
        const takenEmails = new Set<string>();
        if (candidateEmails.length > 0) {
          const emailRes = await client.query<{ email: string }>(
            'SELECT LOWER(email) AS email FROM users WHERE email IS NOT NULL AND LOWER(email) = ANY($1::text[])',
            [candidateEmails]
          );
          emailRes.rows.forEach((r) => takenEmails.add(r.email));
        }

        const seenBatchEmails = new Set<string>();
        const prepared = candidates.map((candidate) => {
          const username = candidate.hall_ticket_number.trim().toLowerCase();
          let emailToStore = `${username}@student.campus360.local`;
          if (candidate.email) {
            const norm = candidate.email.trim().toLowerCase();
            if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(norm) && !takenEmails.has(norm) && !seenBatchEmails.has(norm)) {
              emailToStore = norm;
              seenBatchEmails.add(norm);
            }
          }
          return {
            candidate,
            tempPassword: generateTemporaryPassword(12),
            emailToStore,
          };
        });

        // 3. Chunked bulk hashing + single UNNEST INSERT per chunk
        for (let i = 0; i < prepared.length; i += CHUNK_SIZE) {
          const chunk = prepared.slice(i, i + CHUNK_SIZE);
          const hashedRows = await hashBatch(chunk, cost);

          const usernames = hashedRows.map((r) => r.username);
          const emails = hashedRows.map((r) => r.email);
          const hashes = hashedRows.map((r) => r.passwordHash);
          const studentIds = hashedRows.map((r) => r.studentId);

          const insertRes = await client.query<{ student_id: string; username: string }>(
            `INSERT INTO users (
               username, email, password_hash, role, student_id,
               is_active, must_change_password, account_provisioned_at
             )
             SELECT
               t.username, t.email, t.password_hash, 'student', t.student_id,
               TRUE, TRUE, CURRENT_TIMESTAMP
             FROM UNNEST(
               $1::text[],
               $2::text[],
               $3::text[],
               $4::bigint[]
             ) AS t(username, email, password_hash, student_id)
             ON CONFLICT DO NOTHING
             RETURNING student_id::text AS student_id, username`,
            [usernames, emails, hashes, studentIds]
          );

          const insertedSet = new Set(insertRes.rows.map((r) => r.student_id));
          createdCount += insertRes.rows.length;

          for (const row of hashedRows) {
            if (insertedSet.has(row.studentId)) {
              if (includeCredentials) {
                credentials.push({
                  studentId: row.studentId,
                  hallTicketNumber: row.hallTicketNumber,
                  fullName: row.fullName,
                  username: row.username,
                  temporaryPassword: row.tempPassword,
                });
              }
            } else {
              skippedCount++;
            }
          }
        }
      }

      // 4. Link any legacy student users matching by username but missing student_id
      await client.query(`
        UPDATE users u
        SET student_id = s.id
        FROM students s
        WHERE u.role = 'student'
          AND u.student_id IS NULL
          AND LOWER(u.username) = LOWER(s.hall_ticket_number)
          AND NOT EXISTS (SELECT 1 FROM users u2 WHERE u2.student_id = s.id)
      `);

      const remainingRes = await client.query<{ cnt: string }>(`
        SELECT COUNT(*)::text AS cnt
        FROM students s
        WHERE NOT EXISTS (
          SELECT 1 FROM users u
          WHERE u.student_id = s.id OR LOWER(u.username) = LOWER(s.hall_ticket_number)
        )
      `);
      const remainingWithoutAccount = Number(remainingRes.rows[0]?.cnt || 0);
      const durationMs = Date.now() - startMs;

      // 5. Audit log entry (never stores plaintext passwords!)
      const logRes = await client.query<{ id: string }>(
        `INSERT INTO account_provisioning_logs (
           mode, requested_count, created_count, skipped_count, failed_count,
           duration_ms, triggered_by_user_id, triggered_by_name, error_details
         ) VALUES ($1, $2, $3, $4, $5, $6, $7::bigint, $8, $9::jsonb)
         RETURNING id::text AS id`,
        [
          mode,
          requestedCount,
          createdCount,
          skippedCount,
          errors.length,
          durationMs,
          options.triggeredByUserId || null,
          options.triggeredByName || 'system',
          errors.length > 0 ? JSON.stringify(errors.slice(0, 200)) : null,
        ]
      );

      await client.query('COMMIT');

      return {
        logId: logRes.rows[0].id,
        mode,
        requestedCount,
        createdCount,
        skippedCount,
        failedCount: errors.length,
        durationMs,
        remainingWithoutAccount,
        credentials,
        errors,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Bulk student account provisioning failed (rolled back):', error);
      if (error instanceof ApiError) throw error;
      throw ApiError.internal('Account provisioning batch failed and was safely rolled back.');
    } finally {
      client.release();
    }
  },

  toggleAccountStatus: async (userId: number, isActive: boolean) => {
    const res = await query(
      `UPDATE users
       SET is_active = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2::bigint AND role = 'student'
       RETURNING id::text AS id, username, is_active AS "isActive"`,
      [isActive, userId]
    );
    if (res.rows.length === 0) {
      throw ApiError.notFound('Student account not found.');
    }
    return res.rows[0];
  },

  getProvisioningLogs: async (limit: number = 50) => {
    const safeLimit = Math.min(200, Math.max(1, limit));
    const res = await query(
      `SELECT
         id::text AS id,
         mode,
         requested_count AS "requestedCount",
         created_count AS "createdCount",
         skipped_count AS "skippedCount",
         failed_count AS "failedCount",
         duration_ms AS "durationMs",
         triggered_by_name AS "triggeredBy",
         error_details AS "errorDetails",
         created_at::text AS "createdAt"
       FROM account_provisioning_logs
       ORDER BY created_at DESC
       LIMIT $1`,
      [safeLimit]
    );
    return res.rows;
  },
};
