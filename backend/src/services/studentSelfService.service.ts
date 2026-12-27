import { z } from 'zod';
import { getClient, query } from '../config/database';
import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary';
import { pgStudentRepository } from '../repositories/pgStudent.repository';
import { parseFlexibleDate, normalizeGender, normalizePercentage } from './excel/universalExcelInspector';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';
import { JwtPayload } from '../middleware/auth';

const EDITABLE_FIELD_MAP: Record<string, { column: string; label: string }> = {
  email: { column: 'email', label: 'Personal Email' },
  phoneNumber: { column: 'phone_number', label: 'Mobile Number' },
  fatherName: { column: 'father_name', label: "Father's Name" },
  motherName: { column: 'mother_name', label: "Mother's Name" },
  parentPhone: { column: 'parent_phone', label: 'Parent / Guardian Phone' },
  address: { column: 'address', label: 'Residential Address' },
  emergencyContact: { column: 'emergency_contact', label: 'Emergency Contact' },
  bloodGroup: { column: 'blood_group', label: 'Blood Group' },
  nationality: { column: 'nationality', label: 'Nationality' },
};

const OFFICIAL_CORRECTION_FIELDS: Record<string, { label: string; column: string; table: 'students' | 'enrollment' }> = {
  full_name: { label: 'Official Full Name', column: 'full_name', table: 'students' },
  date_of_birth: { label: 'Date of Birth', column: 'date_of_birth', table: 'students' },
  gender: { label: 'Gender', column: 'gender', table: 'students' },
  hall_ticket_number: { label: 'Hall Ticket Number', column: 'hall_ticket_number', table: 'students' },
  branch: { label: 'Branch', column: 'branch', table: 'students' },
  admission_year: { label: 'Admission Year', column: 'admission_year', table: 'students' },
  admission_number: { label: 'Admission Number', column: 'admission_number', table: 'students' },
  ssc_percentage: { label: 'SSC Percentage', column: 'ssc_percentage', table: 'students' },
  inter_percentage: { label: 'Intermediate Percentage', column: 'inter_percentage', table: 'students' },
  section: { label: 'Section', column: 'section', table: 'students' },
};

const phoneField = z
  .string()
  .trim()
  .refine(
    (v) => v === '' || /^[0-9+\-\s()]{7,20}$/.test(v),
    'Please enter a valid phone number (7-15 digits).'
  )
  .optional();

export const selfUpdateSchema = z
  .object({
    email: z
      .string()
      .trim()
      .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Please enter a valid email address.')
      .optional(),
    phoneNumber: phoneField,
    fatherName: z.string().trim().max(150).optional(),
    motherName: z.string().trim().max(150).optional(),
    parentPhone: phoneField,
    address: z.string().trim().max(600).optional(),
    emergencyContact: phoneField,
    bloodGroup: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || /^(A|B|AB|O)[+-]$/i.test(v),
        'Blood group must be like A+, A-, B+, B-, AB+, AB-, O+, or O-.'
      )
      .optional(),
    nationality: z.string().trim().max(50).optional(),
  })
  .strict();

export const correctionRequestSchema = z.object({
  fieldName: z.string().refine((k) => Boolean(OFFICIAL_CORRECTION_FIELDS[k]), 'Unsupported correction field.'),
  requestedValue: z.string().trim().min(1, 'Requested value is required.').max(200),
  reason: z.string().trim().min(3, 'Please provide a brief reason for this correction.').max(500),
});

export const getCorrectionFieldOptions = () =>
  Object.entries(OFFICIAL_CORRECTION_FIELDS).map(([key, cfg]) => ({
    value: key,
    label: cfg.label,
  }));

/**
 * Resolves a PostgreSQL users.id ONLY if it actually exists AND matches the session username.
 * Prevents FK 23503 (409) errors or mis-attribution when a session originated from legacy SQLite auth.
 */
const resolveValidPgUserId = async (
  runner: { query: (sql: string, params?: any[]) => Promise<any> },
  user: JwtPayload
): Promise<number | null> => {
  const userIdNum = Number(user.id);
  if (isNaN(userIdNum) || userIdNum <= 0) return null;

  if (user.username) {
    const matchRes = await runner.query(
      'SELECT id FROM users WHERE id = $1::bigint AND LOWER(username) = LOWER($2) LIMIT 1',
      [userIdNum, user.username.trim()]
    );
    if (matchRes.rows[0]) return Number(matchRes.rows[0].id);

    // Fallback: locate by username in PostgreSQL
    const byName = await runner.query(
      'SELECT id FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1',
      [user.username.trim()]
    );
    return byName.rows[0] ? Number(byName.rows[0].id) : null;
  }

  const byId = await runner.query('SELECT id FROM users WHERE id = $1::bigint LIMIT 1', [userIdNum]);
  return byId.rows[0] ? Number(byId.rows[0].id) : null;
};

/** Strictly resolves the authenticated student's PostgreSQL student_id from session (never from request body/params). */
export const resolveAuthenticatedStudent = async (user: JwtPayload): Promise<{ id: string; hallTicketNumber: string; name: string }> => {
  if (!user || user.role !== 'student') {
    throw ApiError.forbidden('Student role required.');
  }

  const userIdNum = Number(user.id);
  if (!isNaN(userIdNum) && userIdNum > 0) {
    const res = await query<{ id: string; hall_ticket_number: string; full_name: string; username: string }>(
      `SELECT s.id::text AS id, s.hall_ticket_number, s.full_name, u.username
       FROM users u
       JOIN students s ON u.student_id = s.id
       WHERE u.id = $1::bigint
       LIMIT 1`,
      [userIdNum]
    );
    const row = res.rows[0];
    if (row && (!user.username || row.username.toLowerCase() === user.username.trim().toLowerCase())) {
      return {
        id: row.id,
        hallTicketNumber: row.hall_ticket_number,
        name: row.full_name,
      };
    }
  }

  if (user.username) {
    const res = await query<{ id: string; hall_ticket_number: string; full_name: string }>(
      `SELECT id::text AS id, hall_ticket_number, full_name
       FROM students
       WHERE UPPER(hall_ticket_number) = UPPER($1)
       LIMIT 1`,
      [user.username.trim()]
    );
    if (res.rows[0]) {
      // Backfill users.student_id linkage cleanly ONLY when username matches in PostgreSQL
      await query(
        'UPDATE users SET student_id = $1::bigint WHERE LOWER(username) = LOWER($2) AND student_id IS NULL',
        [res.rows[0].id, user.username.trim()]
      ).catch(() => {});
      return {
        id: res.rows[0].id,
        hallTicketNumber: res.rows[0].hall_ticket_number,
        name: res.rows[0].full_name,
      };
    }
  }

  throw ApiError.notFound('No student record is linked to this account. Please contact the administrator.');
};

export const computeProfileCompletion = (student: any) => {
  const checks: Array<{ key: string; label: string; value: unknown }> = [
    { key: 'email', label: 'Personal Email', value: student.email },
    { key: 'phoneNumber', label: 'Mobile Number', value: student.phoneNumber },
    { key: 'fatherName', label: "Father's Name", value: student.fatherName },
    { key: 'motherName', label: "Mother's Name", value: student.motherName },
    { key: 'parentPhone', label: 'Parent / Guardian Phone', value: student.parentPhone },
    { key: 'address', label: 'Residential Address', value: student.address },
    { key: 'emergencyContact', label: 'Emergency Contact', value: student.emergencyContact },
    { key: 'bloodGroup', label: 'Blood Group', value: student.bloodGroup },
    { key: 'nationality', label: 'Nationality', value: student.nationality },
    { key: 'photoUrl', label: 'Profile Photo', value: student.photoUrl },
    { key: 'dateOfBirth', label: 'Date of Birth', value: student.dateOfBirth },
    { key: 'gender', label: 'Gender', value: student.gender },
  ];

  const completed = checks.filter((c) => c.value !== null && c.value !== undefined && String(c.value).trim() !== '').length;
  const missingFields = checks
    .filter((c) => c.value === null || c.value === undefined || String(c.value).trim() === '')
    .map((c) => c.label);

  return {
    percentage: Math.round((completed / checks.length) * 100),
    completedCount: completed,
    totalCount: checks.length,
    missingFields,
  };
};

const maskSensitiveProfile = (student: any) => {
  const mask = (v?: string | null) => {
    if (!v) return null;
    const s = String(v).trim();
    return s.length <= 4 ? 'XXXX' : `${'X'.repeat(Math.max(4, s.length - 4))}-${s.slice(-4)}`;
  };
  return {
    ...student,
    aadhaarMasked: student.aadhaarNumber ? `XXXX-XXXX-${String(student.aadhaarNumber).slice(-4)}` : null,
    abcIdMasked: mask(student.abcId),
    aadhaarNumber: null,
    abcId: null,
  };
};

export const studentSelfService = {
  getMyProfile: async (user: JwtPayload) => {
    const identity = await resolveAuthenticatedStudent(user);
    const full = await pgStudentRepository.findStudentById(identity.id);
    if (!full) throw ApiError.notFound('Student profile not found.');
    const masked = maskSensitiveProfile(full);
    const completion = computeProfileCompletion(masked);
    return {
      profile: masked,
      completion,
      correctionFields: getCorrectionFieldOptions(),
    };
  },

  getMyDashboard: async (user: JwtPayload) => {
    const identity = await resolveAuthenticatedStudent(user);
    const full = await pgStudentRepository.findStudentById(identity.id);
    if (!full) throw ApiError.notFound('Student profile not found.');
    const masked = maskSensitiveProfile(full);
    const completion = computeProfileCompletion(masked);

    // Real PostgreSQL academic summary (zero fake data)
    const pgUserId = await resolveValidPgUserId({ query }, user);
    const [semSummaryRes, backlogRes, pendingReqRes, notifRes] = await Promise.all([
      query<{ sgpa: string | null; cgpa: string | null; earned_credits: string | null; total_credits: string | null }>(
        `SELECT sgpa::text, cgpa::text, earned_credits::text, total_credits::text
         FROM student_semester_results
         WHERE student_id = $1::bigint
         ORDER BY id DESC
         LIMIT 1`,
        [identity.id]
      ),
      query<{ total_subjects: string; backlogs: string }>(
        `SELECT
           COUNT(*)::text AS total_subjects,
           COUNT(*) FILTER (WHERE UPPER(COALESCE(result_status, '')) IN ('FAIL', 'AB', 'ABSENT'))::text AS backlogs
         FROM exam_results
         WHERE student_id = $1::bigint`,
        [identity.id]
      ),
      query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
         FROM student_profile_correction_requests
         WHERE student_id = $1::bigint AND status = 'PENDING'`,
        [identity.id]
      ),
      query(
        `SELECT id::text AS id, title, message, category, is_read AS "isRead", created_at::text AS "createdAt"
         FROM self_service_notifications
         WHERE ($1::bigint IS NOT NULL AND recipient_user_id = $1::bigint) OR recipient_role = 'student'
         ORDER BY created_at DESC
         LIMIT 6`,
        [pgUserId]
      ),
    ]);

    const latestSem = semSummaryRes.rows[0] || null;
    const totalSubjects = Number(backlogRes.rows[0]?.total_subjects || 0);
    const activeBacklogs = Number(backlogRes.rows[0]?.backlogs || 0);

    return {
      student: {
        id: masked.id,
        name: masked.name,
        hallTicketNumber: masked.hallTicketNumber,
        photoUrl: masked.photoUrl || null,
        departmentName: masked.departmentName || masked.departmentCode || null,
        branch: masked.branch || null,
        programName: masked.programName || masked.programCode || null,
        batchName: masked.batchName || null,
        sectionName: masked.sectionName || null,
        currentSemesterName: masked.currentSemesterName || null,
        profileUpdatedAt: masked.profileUpdatedAt || masked.updatedAt || null,
      },
      completion,
      metrics: {
        attendancePercentage: masked.attendanceSummary?.percentage ?? null,
        attendancePresent: masked.attendanceSummary?.present ?? 0,
        attendanceTotal: masked.attendanceSummary?.total ?? 0,
        currentCgpa: latestSem?.cgpa != null ? Number(latestSem.cgpa) : null,
        latestSgpa: latestSem?.sgpa != null ? Number(latestSem.sgpa) : null,
        totalCreditsEarned: latestSem?.earned_credits != null ? Number(latestSem.earned_credits) : null,
        activeBacklogs: totalSubjects > 0 ? activeBacklogs : null,
        totalSubjectsRecorded: totalSubjects,
        pendingCorrectionRequests: Number(pendingReqRes.rows[0]?.cnt || 0),
      },
      notifications: notifRes.rows,
    };
  },

  updateMyProfile: async (user: JwtPayload, rawBody: unknown) => {
    const parsed = selfUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      const messages = parsed.error.issues.map((i) => `${i.path.join('.') || 'field'}: ${i.message}`);
      throw ApiError.badRequest(
        'One or more fields are invalid or not permitted for self-service editing.',
        messages
      );
    }

    const identity = await resolveAuthenticatedStudent(user);
    const input = parsed.data;
    const keys = Object.keys(input) as Array<keyof typeof input>;
    if (keys.length === 0) {
      throw ApiError.badRequest('No editable fields provided.');
    }

    const client = await getClient();
    try {
      await client.query('BEGIN');

      const existingRes = await client.query<Record<string, any>>(
        `SELECT email, phone_number, father_name, mother_name, parent_phone,
                address, emergency_contact, blood_group, nationality
         FROM students WHERE id = $1::bigint FOR UPDATE`,
        [identity.id]
      );
      if (existingRes.rows.length === 0) {
        throw ApiError.notFound('Student record not found.');
      }
      const existing = existingRes.rows[0];

      const setClauses: string[] = [];
      const params: any[] = [];
      const changes: Array<{ fieldName: string; oldValue: string | null; newValue: string | null }> = [];

      for (const key of keys) {
        const meta = EDITABLE_FIELD_MAP[key];
        const rawVal = input[key];
        if (!meta || rawVal === undefined) continue;

        let normalized: string | null = String(rawVal).trim();
        if (normalized === '') normalized = null;
        if (key === 'email' && normalized) normalized = normalized.toLowerCase();
        if (key === 'bloodGroup' && normalized) normalized = normalized.toUpperCase();

        const oldVal = existing[meta.column] !== null && existing[meta.column] !== undefined
          ? String(existing[meta.column])
          : null;

        if (oldVal === normalized) continue;

        params.push(normalized);
        setClauses.push(`${meta.column} = $${params.length}`);
        changes.push({ fieldName: meta.column, oldValue: oldVal, newValue: normalized });
      }

      if (setClauses.length > 0) {
        setClauses.push('profile_updated_at = CURRENT_TIMESTAMP');
        setClauses.push('updated_at = CURRENT_TIMESTAMP');
        params.push(identity.id);
        await client.query(
          `UPDATE students SET ${setClauses.join(', ')} WHERE id = $${params.length}::bigint`,
          params
        );

        const pgUserId = await resolveValidPgUserId(client, user);
        for (const ch of changes) {
          await client.query(
            `INSERT INTO student_profile_audit_logs (
              student_id, changed_by_user_id, changed_by_role, changed_by_name,
              change_source, field_name, old_value, new_value
            ) VALUES ($1::bigint, $2::bigint, 'student', $3, 'SELF_UPDATE', $4, $5, $6)`,
            [
              identity.id,
              pgUserId,
              identity.name,
              ch.fieldName,
              ch.oldValue,
              ch.newValue,
            ]
          );
        }
      }

      await client.query('COMMIT');

      const updatedProfile = await studentSelfService.getMyProfile(user);
      return {
        updatedFieldsCount: changes.length,
        updatedFields: changes.map((c) => c.fieldName),
        ...updatedProfile,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Student self-service update failed:', error);
      if (error instanceof ApiError) throw error;
      throw ApiError.internal('Failed to update profile.');
    } finally {
      client.release();
    }
  },

  uploadMyPhoto: async (user: JwtPayload, file?: Express.Multer.File) => {
    if (!file || !file.buffer) {
      throw ApiError.badRequest('Please select an image file (JPEG, PNG, or WebP).');
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      throw ApiError.badRequest('Only JPEG, PNG, and WebP images are allowed for profile photos.');
    }
    if (file.size > 2 * 1024 * 1024) {
      throw ApiError.badRequest('Profile photo must be smaller than 2 MB.');
    }

    const identity = await resolveAuthenticatedStudent(user);
    let photoUrl: string;

    if (isCloudinaryConfigured()) {
      const dataUri = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
      const uploaded = await cloudinary.uploader.upload(dataUri, {
        folder: 'campus360/profile_photos',
        resource_type: 'image',
      });
      photoUrl = uploaded.secure_url;
    } else {
      // Safe local fallback when Cloudinary is not configured
      photoUrl = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
    }

    const client = await getClient();
    try {
      await client.query('BEGIN');
      const pgUserId = await resolveValidPgUserId(client, user);
      await client.query(
        'UPDATE students SET photo_url = $1, profile_updated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $2::bigint',
        [photoUrl, identity.id]
      );
      await client.query(
        `INSERT INTO student_profile_audit_logs (
          student_id, changed_by_user_id, changed_by_role, changed_by_name,
          change_source, field_name, old_value, new_value
        ) VALUES ($1::bigint, $2::bigint, 'student', $3, 'SELF_UPDATE', 'photo_url', NULL, 'updated')`,
        [identity.id, pgUserId, identity.name]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return { photoUrl };
  },

  createCorrectionRequest: async (user: JwtPayload, rawBody: unknown) => {
    const parsed = correctionRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw ApiError.badRequest(
        'Invalid correction request.',
        parsed.error.issues.map((i) => i.message)
      );
    }

    const identity = await resolveAuthenticatedStudent(user);
    const meta = OFFICIAL_CORRECTION_FIELDS[parsed.data.fieldName];

    // Check duplicate pending request for same field
    const dup = await query(
      `SELECT id FROM student_profile_correction_requests
       WHERE student_id = $1::bigint AND field_name = $2 AND status = 'PENDING'`,
      [identity.id, parsed.data.fieldName]
    );
    if (dup.rows.length > 0) {
      throw ApiError.conflict(`You already have a pending correction request for ${meta.label}.`);
    }

    const curRes = await query<Record<string, any>>(
      `SELECT "${meta.column}"::text AS val FROM students WHERE id = $1::bigint`,
      [identity.id]
    );
    const currentValue = curRes.rows[0]?.val ?? null;

    // Basic format check on requested value
    let normalizedReqValue = parsed.data.requestedValue.trim();
    if (parsed.data.fieldName === 'date_of_birth') {
      const d = parseFlexibleDate(normalizedReqValue);
      if (!d) throw ApiError.badRequest('Date of Birth must be a valid date (e.g., YYYY-MM-DD or DD-MM-YYYY).');
      normalizedReqValue = d;
    } else if (parsed.data.fieldName === 'gender') {
      normalizedReqValue = normalizeGender(normalizedReqValue) || normalizedReqValue;
    } else if (parsed.data.fieldName === 'ssc_percentage' || parsed.data.fieldName === 'inter_percentage') {
      const p = normalizePercentage(normalizedReqValue);
      if (!p.valid || p.value === null) throw ApiError.badRequest('Percentage must be a number between 0 and 100.');
      normalizedReqValue = String(p.value);
    } else if (parsed.data.fieldName === 'hall_ticket_number') {
      normalizedReqValue = normalizedReqValue.toUpperCase();
    } else if (parsed.data.fieldName === 'admission_year') {
      const yr = Number(normalizedReqValue);
      if (!Number.isInteger(yr) || yr < 1990 || yr > 2100) {
        throw ApiError.badRequest('Admission year must be a valid 4-digit year.');
      }
      normalizedReqValue = String(yr);
    }

    const client = await getClient();
    try {
      await client.query('BEGIN');
      const pgUserId = await resolveValidPgUserId(client, user);
      const ins = await client.query(
        `INSERT INTO student_profile_correction_requests (
          student_id, requested_by_user_id, field_name, current_value, requested_value, reason, status
        ) VALUES ($1::bigint, $2::bigint, $3, $4, $5, $6, 'PENDING')
        RETURNING id::text AS id, field_name AS "fieldName", current_value AS "currentValue",
                  requested_value AS "requestedValue", reason, status, created_at::text AS "createdAt"`,
        [
          identity.id,
          pgUserId,
          parsed.data.fieldName,
          currentValue,
          normalizedReqValue,
          parsed.data.reason,
        ]
      );

      // Notify admins in PostgreSQL
      await client.query(
        `INSERT INTO self_service_notifications (recipient_role, title, message, category)
         VALUES ('admin', $1, $2, 'PROFILE_CORRECTION')`,
        [
          `Profile Correction Request: ${identity.hallTicketNumber}`,
          `${identity.name} (${identity.hallTicketNumber}) requested to update ${meta.label} from "${currentValue || 'Not Set'}" to "${normalizedReqValue}".`,
        ]
      );

      await client.query('COMMIT');
      return { ...ins.rows[0], fieldLabel: meta.label };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  listMyCorrectionRequests: async (user: JwtPayload) => {
    const identity = await resolveAuthenticatedStudent(user);
    const res = await query(
      `SELECT id::text AS id, field_name AS "fieldName", current_value AS "currentValue",
              requested_value AS "requestedValue", reason, status,
              reviewed_by_name AS "reviewedByName", reviewer_notes AS "reviewerNotes",
              created_at::text AS "createdAt", reviewed_at::text AS "reviewedAt"
       FROM student_profile_correction_requests
       WHERE student_id = $1::bigint
       ORDER BY created_at DESC`,
      [identity.id]
    );
    return res.rows.map((r: any) => ({
      ...r,
      fieldLabel: OFFICIAL_CORRECTION_FIELDS[r.fieldName]?.label || r.fieldName,
    }));
  },

  listMyAuditLogs: async (user: JwtPayload) => {
    const identity = await resolveAuthenticatedStudent(user);
    return studentSelfService.getStudentAuditLogs(identity.id);
  },

  listMyNotifications: async (user: JwtPayload) => {
    const pgUserId = await resolveValidPgUserId({ query }, user);
    const res = await query(
      `SELECT id::text AS id, title, message, category, is_read AS "isRead", created_at::text AS "createdAt"
       FROM self_service_notifications
       WHERE ($1::bigint IS NOT NULL AND recipient_user_id = $1::bigint) OR recipient_role = 'student'
       ORDER BY created_at DESC
       LIMIT 50`,
      [pgUserId]
    );
    return res.rows;
  },

  getStudentAuditLogs: async (studentId: string | number) => {
    const res = await query(
      `SELECT id::text AS id, changed_by_role AS "changedByRole", changed_by_name AS "changedByName",
              change_source AS "changeSource", field_name AS "fieldName",
              old_value AS "oldValue", new_value AS "newValue",
              reason,
              correction_request_id::text AS "correctionRequestId",
              created_at::text AS "createdAt"
       FROM student_profile_audit_logs
       WHERE student_id = $1::bigint
       ORDER BY created_at DESC
       LIMIT 100`,
      [studentId]
    );
    return res.rows;
  },

  // --- ADMIN REVIEW WORKFLOW ---
  listAllCorrectionRequests: async (status?: string) => {
    const params: any[] = [];
    let where = '';
    if (status && ['PENDING', 'APPROVED', 'REJECTED'].includes(status.toUpperCase())) {
      params.push(status.toUpperCase());
      where = 'WHERE r.status = $1';
    }
    const res = await query(
      `SELECT r.id::text AS id, r.student_id::text AS "studentId",
              s.hall_ticket_number AS "hallTicketNumber", s.full_name AS "studentName",
              r.field_name AS "fieldName", r.current_value AS "currentValue",
              r.requested_value AS "requestedValue", r.reason, r.status,
              r.reviewed_by_name AS "reviewedByName", r.reviewer_notes AS "reviewerNotes",
              r.created_at::text AS "createdAt", r.reviewed_at::text AS "reviewedAt"
       FROM student_profile_correction_requests r
       JOIN students s ON r.student_id = s.id
       ${where}
       ORDER BY CASE WHEN r.status = 'PENDING' THEN 0 ELSE 1 END, r.created_at DESC`,
      params
    );
    return res.rows.map((r: any) => ({
      ...r,
      fieldLabel: OFFICIAL_CORRECTION_FIELDS[r.fieldName]?.label || r.fieldName,
    }));
  },

  reviewCorrectionRequest: async (
    adminUser: JwtPayload,
    requestId: number,
    decision: 'APPROVED' | 'REJECTED',
    reviewerNotes?: string
  ) => {
    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      throw ApiError.badRequest('Decision must be APPROVED or REJECTED.');
    }

    const client = await getClient();
    try {
      await client.query('BEGIN');

      const reqRes = await client.query<any>(
        `SELECT r.*, s.hall_ticket_number, s.full_name
         FROM student_profile_correction_requests r
         JOIN students s ON r.student_id = s.id
         WHERE r.id = $1::bigint
         FOR UPDATE`,
        [requestId]
      );
      if (reqRes.rows.length === 0) {
        throw ApiError.notFound('Correction request not found.');
      }
      const reqRow = reqRes.rows[0];
      if (reqRow.status !== 'PENDING') {
        throw ApiError.conflict(`This request has already been ${reqRow.status.toLowerCase()}.`);
      }

      const meta = OFFICIAL_CORRECTION_FIELDS[reqRow.field_name];
      if (!meta) {
        throw ApiError.badRequest('Unsupported correction field.');
      }

      if (decision === 'APPROVED') {
        let typedVal: any = reqRow.requested_value;
        if (reqRow.field_name === 'admission_year') typedVal = Number(typedVal);
        if (reqRow.field_name === 'ssc_percentage' || reqRow.field_name === 'inter_percentage') typedVal = Number(typedVal);

        await client.query(
          `UPDATE students
           SET "${meta.column}" = $1, profile_updated_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE id = $2::bigint`,
          [typedVal, reqRow.student_id]
        );

        // Keep linked username in sync if hall ticket number changed
        if (reqRow.field_name === 'hall_ticket_number' && reqRow.requested_by_user_id) {
          await client.query(
            'UPDATE users SET username = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2::bigint',
            [String(typedVal).toLowerCase(), reqRow.requested_by_user_id]
          );
        }

        await client.query(
          `INSERT INTO student_profile_audit_logs (
            student_id, changed_by_user_id, changed_by_role, changed_by_name,
            change_source, field_name, old_value, new_value, correction_request_id
          ) VALUES ($1::bigint, $2::bigint, 'admin', $3, 'CORRECTION_APPROVED', $4, $5, $6, $7::bigint)`,
          [
            reqRow.student_id,
            Number(adminUser.id) || null,
            adminUser.username || 'admin',
            meta.column,
            reqRow.current_value,
            reqRow.requested_value,
            requestId,
          ]
        );
      }

      const updRes = await client.query(
        `UPDATE student_profile_correction_requests
         SET status = $1, reviewed_by_user_id = $2::bigint, reviewed_by_name = $3,
             reviewer_notes = $4, reviewed_at = CURRENT_TIMESTAMP
         WHERE id = $5::bigint
         RETURNING id::text AS id, field_name AS "fieldName", current_value AS "currentValue",
                   requested_value AS "requestedValue", status, reviewed_by_name AS "reviewedByName",
                   reviewer_notes AS "reviewerNotes", reviewed_at::text AS "reviewedAt"`,
        [decision, Number(adminUser.id) || null, adminUser.username || 'admin', reviewerNotes || null, requestId]
      );

      // Notify student
      if (reqRow.requested_by_user_id) {
        await client.query(
          `INSERT INTO self_service_notifications (recipient_user_id, title, message, category)
           VALUES ($1::bigint, $2, $3, 'PROFILE_CORRECTION')`,
          [
            reqRow.requested_by_user_id,
            `Correction Request ${decision === 'APPROVED' ? 'Approved' : 'Rejected'}: ${meta.label}`,
            decision === 'APPROVED'
              ? `Your request to update ${meta.label} to "${reqRow.requested_value}" was approved and applied to your profile.${reviewerNotes ? ` Note: ${reviewerNotes}` : ''}`
              : `Your request to update ${meta.label} to "${reqRow.requested_value}" was rejected.${reviewerNotes ? ` Reason: ${reviewerNotes}` : ''}`,
          ]
        );
      }

      await client.query('COMMIT');
      return { ...updRes.rows[0], fieldLabel: meta.label };
    } catch (error) {
      await client.query('ROLLBACK');
      if (error instanceof ApiError) throw error;
      logger.error('Failed to review correction request:', error);
      throw ApiError.internal('Failed to process correction request.');
    } finally {
      client.release();
    }
  },
};
