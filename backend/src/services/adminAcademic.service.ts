import { z } from 'zod';
import { getClient } from '../config/database';
import { JwtPayload } from '../middleware/auth';
import { pgStudentRepository } from '../repositories/pgStudent.repository';
import { parseFlexibleDate, normalizePercentage } from './excel/universalExcelInspector';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';

const optionalNullableInt = z.union([z.number().int(), z.string(), z.null()]).optional();
const optionalNullableText = z.union([z.string(), z.null()]).optional();

export const adminAcademicUpdateSchema = z
  .object({
    // Admission Info
    hallTicketNumber: z.string().trim().min(2).max(50).optional(),
    admissionNumber: optionalNullableText,
    admissionYear: optionalNullableInt,
    admissionType: optionalNullableText,
    joinedDate: optionalNullableText,

    // Academic Hierarchy (strictly validated against master tables)
    departmentId: optionalNullableInt,
    programId: optionalNullableInt,
    batchId: optionalNullableInt,
    sectionId: optionalNullableInt,
    currentSemesterId: optionalNullableInt,
    branch: optionalNullableText,
    year: optionalNullableInt,
    enrollmentStatus: z.enum(['ACTIVE', 'INACTIVE', 'GRADUATED', 'SUSPENDED']).optional(),

    // Previous Academic Percentages
    sscPercentage: z.union([z.number(), z.string(), z.null()]).optional(),
    interPercentage: z.union([z.number(), z.string(), z.null()]).optional(),
    previousPercentage: z.union([z.number(), z.string(), z.null()]).optional(),

    // Other Academic Info
    category: optionalNullableText,

    // Optional reason recorded in audit log
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

function toPosInt(val: unknown, label: string): number | null {
  if (val === null || val === undefined || String(val).trim() === '') return null;
  const n = Number(val);
  if (!Number.isInteger(n) || n <= 0) {
    throw ApiError.badRequest(`Invalid ${label}: must be a valid positive ID.`);
  }
  return n;
}

function normText(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s === '' ? null : s;
}

export const adminAcademicService = {
  updateStudentAcademicDetails: async (
    adminUser: JwtPayload,
    identifier: string,
    rawBody: unknown
  ) => {
    if (!adminUser || adminUser.role !== 'admin') {
      throw ApiError.forbidden('Only administrators can edit official academic details.');
    }

    const parsed = adminAcademicUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw ApiError.badRequest(
        'Invalid or restricted academic fields supplied. Marks, SGPA, CGPA, credits, and calculated backlogs cannot be edited here.',
        parsed.error.issues.map((i) => `${i.path.join('.') || 'field'}: ${i.message}`)
      );
    }

    const input = parsed.data;
    const reason = input.reason ? input.reason.trim() : null;
    const client = await getClient();

    try {
      await client.query('BEGIN');

      // 1. Locate student safely (numeric id or hall ticket)
      const stuRes = await client.query<any>(
        `SELECT s.*
         FROM students s
         WHERE (
           CASE
             WHEN $1 ~ '^[0-9]+$' THEN s.id = $1::bigint OR UPPER(s.hall_ticket_number) = UPPER($1)
             ELSE UPPER(s.hall_ticket_number) = UPPER($1)
           END
         )
         LIMIT 1
         FOR UPDATE`,
        [identifier.trim()]
      );
      if (stuRes.rows.length === 0) {
        throw ApiError.notFound(`Student "${identifier}" not found.`);
      }
      const existingStudent = stuRes.rows[0];
      const studentId = String(existingStudent.id);

      // Load existing enrollment (if any)
      const enrRes = await client.query<any>(
        `SELECT sae.*, b.batch_name, b.program_id, p.department_id, sec.section_name
         FROM student_academic_enrollments sae
         LEFT JOIN academic_batches b ON sae.academic_batch_id = b.id
         LEFT JOIN programs p ON b.program_id = p.id
         LEFT JOIN sections sec ON sae.section_id = sec.id
         WHERE sae.student_id = $1::bigint
         ORDER BY sae.id DESC
         LIMIT 1
         FOR UPDATE OF sae`,
        [studentId]
      );
      const existingEnr = enrRes.rows[0] || null;

      // 2. Validate master-table references strictly
      const nextDeptId =
        input.departmentId !== undefined ? toPosInt(input.departmentId, 'departmentId') : undefined;
      const nextProgramId =
        input.programId !== undefined ? toPosInt(input.programId, 'programId') : undefined;
      const nextBatchId =
        input.batchId !== undefined ? toPosInt(input.batchId, 'batchId') : undefined;
      const nextSectionId =
        input.sectionId !== undefined ? toPosInt(input.sectionId, 'sectionId') : undefined;
      const nextSemesterId =
        input.currentSemesterId !== undefined ? toPosInt(input.currentSemesterId, 'currentSemesterId') : undefined;

      let deptRow: any = null;
      if (nextDeptId !== undefined && nextDeptId !== null) {
        const r = await client.query('SELECT id, department_name, department_code FROM departments WHERE id = $1::bigint', [nextDeptId]);
        if (r.rows.length === 0) throw ApiError.badRequest(`Department ID ${nextDeptId} does not exist.`);
        deptRow = r.rows[0];
      }

      let progRow: any = null;
      if (nextProgramId !== undefined && nextProgramId !== null) {
        const r = await client.query('SELECT id, program_name, department_id FROM programs WHERE id = $1::bigint', [nextProgramId]);
        if (r.rows.length === 0) throw ApiError.badRequest(`Program ID ${nextProgramId} does not exist.`);
        progRow = r.rows[0];
        if (deptRow && Number(progRow.department_id) !== Number(deptRow.id)) {
          throw ApiError.badRequest('Selected program does not belong to the selected department.');
        }
      }

      let batchRow: any = null;
      if (nextBatchId !== undefined && nextBatchId !== null) {
        const r = await client.query('SELECT id, batch_name, program_id FROM academic_batches WHERE id = $1::bigint', [nextBatchId]);
        if (r.rows.length === 0) throw ApiError.badRequest(`Academic batch ID ${nextBatchId} does not exist.`);
        batchRow = r.rows[0];
        if (progRow && Number(batchRow.program_id) !== Number(progRow.id)) {
          throw ApiError.badRequest('Selected batch does not belong to the selected program.');
        }
      }

      let sectionRow: any = null;
      if (nextSectionId !== undefined && nextSectionId !== null) {
        const r = await client.query('SELECT id, section_name, academic_batch_id FROM sections WHERE id = $1::bigint', [nextSectionId]);
        if (r.rows.length === 0) throw ApiError.badRequest(`Section ID ${nextSectionId} does not exist.`);
        sectionRow = r.rows[0];
        const effectiveBatchId = nextBatchId !== undefined ? nextBatchId : existingEnr ? Number(existingEnr.academic_batch_id) : null;
        if (effectiveBatchId && Number(sectionRow.academic_batch_id) !== effectiveBatchId) {
          throw ApiError.badRequest('Selected section does not belong to the selected academic batch.');
        }
      }

      let semRow: any = null;
      if (nextSemesterId !== undefined && nextSemesterId !== null) {
        const r = await client.query('SELECT id, semester_name FROM semesters WHERE id = $1::bigint', [nextSemesterId]);
        if (r.rows.length === 0) throw ApiError.badRequest(`Semester ID ${nextSemesterId} does not exist.`);
        semRow = r.rows[0];
      }

      // 3. Build students table updates + collect audit diffs
      const studentUpdates: string[] = [];
      const studentParams: any[] = [];
      const auditEntries: Array<{ field: string; oldVal: string | null; newVal: string | null }> = [];

      const queueStudentField = (col: string, nextVal: any, existingVal: any, auditLabel?: string) => {
        const oStr = existingVal === null || existingVal === undefined ? null : String(existingVal);
        const nStr = nextVal === null || nextVal === undefined ? null : String(nextVal);
        if (oStr === nStr) return;
        studentParams.push(nextVal);
        studentUpdates.push(`"${col}" = $${studentParams.length}`);
        auditEntries.push({ field: auditLabel || col, oldVal: oStr, newVal: nStr });
      };

      if (input.hallTicketNumber !== undefined) {
        const nextHT = input.hallTicketNumber.trim().toUpperCase();
        if (nextHT !== String(existingStudent.hall_ticket_number).toUpperCase()) {
          const dup = await client.query(
            'SELECT id FROM students WHERE UPPER(hall_ticket_number) = UPPER($1) AND id <> $2::bigint',
            [nextHT, studentId]
          );
          if (dup.rows.length > 0) {
            throw ApiError.conflict(`Hall ticket number "${nextHT}" is already assigned to another student.`);
          }
          queueStudentField('hall_ticket_number', nextHT, existingStudent.hall_ticket_number);
          // Sync linked student login username cleanly if present
          await client.query(
            'UPDATE users SET username = $1, updated_at = CURRENT_TIMESTAMP WHERE student_id = $2::bigint AND role = \'student\'',
            [nextHT.toLowerCase(), studentId]
          );
        }
      }

      if (input.admissionNumber !== undefined) {
        queueStudentField('admission_number', normText(input.admissionNumber), existingStudent.admission_number);
      }

      if (input.admissionYear !== undefined) {
        const raw = input.admissionYear;
        let yr: number | null = null;
        if (raw !== null && String(raw).trim() !== '') {
          yr = Number(raw);
          if (!Number.isInteger(yr) || yr < 1990 || yr > 2100) {
            throw ApiError.badRequest('Admission year must be a valid 4-digit year (1990-2100).');
          }
        }
        queueStudentField('admission_year', yr, existingStudent.admission_year);
      }

      if (input.admissionType !== undefined) {
        queueStudentField('admission_type', normText(input.admissionType), existingStudent.admission_type);
      }

      if (input.branch !== undefined) {
        queueStudentField('branch', normText(input.branch), existingStudent.branch);
      } else if (deptRow) {
        // Keep branch in sync when admin selects department explicitly
        queueStudentField('branch', deptRow.department_name, existingStudent.branch);
      }

      if (input.year !== undefined) {
        const raw = input.year;
        let y: number | null = null;
        if (raw !== null && String(raw).trim() !== '') {
          y = Number(raw);
          if (!Number.isInteger(y) || y < 1 || y > 10) {
            throw ApiError.badRequest('Current academic year must be between 1 and 10.');
          }
        }
        queueStudentField('year', y, existingStudent.year);
      }

      if (input.category !== undefined) {
        queueStudentField('category', normText(input.category), existingStudent.category);
      }

      if (input.enrollmentStatus !== undefined) {
        queueStudentField('academic_status', input.enrollmentStatus, existingStudent.academic_status);
      }

      if (nextSemesterId !== undefined) {
        const prevSemId = existingStudent.current_semester_id ? Number(existingStudent.current_semester_id) : null;
        if (prevSemId !== nextSemesterId) {
          studentParams.push(nextSemesterId);
          studentUpdates.push(`current_semester_id = $${studentParams.length}::bigint`);
          auditEntries.push({
            field: 'current_semester',
            oldVal: prevSemId ? String(prevSemId) : null,
            newVal: semRow ? semRow.semester_name : null,
          });
        }
      }

      const pctFields: Array<['sscPercentage' | 'interPercentage' | 'previousPercentage', string]> = [
        ['sscPercentage', 'ssc_percentage'],
        ['interPercentage', 'inter_percentage'],
        ['previousPercentage', 'previous_percentage'],
      ];
      for (const [key, col] of pctFields) {
        if (input[key] !== undefined) {
          const p = normalizePercentage(input[key]);
          if (!p.valid) throw ApiError.badRequest(`${key} must be a valid number between 0 and 100.`);
          const oldNum = existingStudent[col] !== null && existingStudent[col] !== undefined ? Number(existingStudent[col]) : null;
          if (oldNum !== p.value) {
            studentParams.push(p.value);
            studentUpdates.push(`"${col}" = $${studentParams.length}::numeric`);
            auditEntries.push({
              field: col,
              oldVal: oldNum !== null ? String(oldNum) : null,
              newVal: p.value !== null ? String(p.value) : null,
            });
          }
        }
      }

      if (sectionRow) {
        queueStudentField('section', sectionRow.section_name, existingStudent.section);
      }

      if (studentUpdates.length > 0) {
        studentUpdates.push('profile_updated_at = CURRENT_TIMESTAMP');
        studentUpdates.push('updated_at = CURRENT_TIMESTAMP');
        studentParams.push(studentId);
        await client.query(
          `UPDATE students SET ${studentUpdates.join(', ')} WHERE id = $${studentParams.length}::bigint`,
          studentParams
        );
      }

      // 4. Safely update/create student_academic_enrollments when batch/section/status/joinedDate provided
      let joinedDateParsed: string | null | undefined = undefined;
      if (input.joinedDate !== undefined) {
        if (input.joinedDate === null || String(input.joinedDate).trim() === '') {
          joinedDateParsed = null;
        } else {
          const d = parseFlexibleDate(input.joinedDate);
          if (!d) throw ApiError.badRequest('Joined Date must be a valid date (YYYY-MM-DD).');
          joinedDateParsed = d;
        }
      }

      const enrollmentTouched =
        nextBatchId !== undefined ||
        nextSectionId !== undefined ||
        input.enrollmentStatus !== undefined ||
        joinedDateParsed !== undefined;

      if (enrollmentTouched) {
        const targetBatchId = nextBatchId !== undefined ? nextBatchId : existingEnr ? Number(existingEnr.academic_batch_id) : null;
        const targetSectionId = nextSectionId !== undefined ? nextSectionId : existingEnr?.section_id ? Number(existingEnr.section_id) : null;
        const targetStatus = input.enrollmentStatus || existingEnr?.enrollment_status || 'ACTIVE';
        const targetJoined = joinedDateParsed !== undefined ? joinedDateParsed : existingEnr?.joined_date || null;

        if (existingEnr) {
          if (targetBatchId !== null && Number(existingEnr.academic_batch_id) !== targetBatchId) {
            auditEntries.push({
              field: 'academic_batch',
              oldVal: existingEnr.batch_name || String(existingEnr.academic_batch_id),
              newVal: batchRow ? batchRow.batch_name : String(targetBatchId),
            });
          }
          if (nextSectionId !== undefined && Number(existingEnr.section_id || 0) !== Number(targetSectionId || 0)) {
            auditEntries.push({
              field: 'enrollment_section',
              oldVal: existingEnr.section_name || null,
              newVal: sectionRow ? sectionRow.section_name : null,
            });
          }
          if (input.enrollmentStatus && existingEnr.enrollment_status !== input.enrollmentStatus) {
            auditEntries.push({
              field: 'enrollment_status',
              oldVal: existingEnr.enrollment_status || null,
              newVal: input.enrollmentStatus,
            });
          }
          if (joinedDateParsed !== undefined) {
            const oldJoined = existingEnr.joined_date ? String(existingEnr.joined_date).slice(0, 10) : null;
            if (oldJoined !== joinedDateParsed) {
              auditEntries.push({ field: 'joined_date', oldVal: oldJoined, newVal: joinedDateParsed });
            }
          }

          await client.query(
            `UPDATE student_academic_enrollments SET
               academic_batch_id = COALESCE($1::bigint, academic_batch_id),
               section_id = $2::bigint,
               enrollment_status = $3,
               joined_date = $4::date,
               updated_at = CURRENT_TIMESTAMP
             WHERE id = $5::bigint`,
            [targetBatchId, targetSectionId, targetStatus, targetJoined, existingEnr.id]
          );
        } else if (targetBatchId !== null) {
          await client.query(
            `INSERT INTO student_academic_enrollments (
               student_id, academic_batch_id, section_id, enrollment_status, joined_date
             ) VALUES ($1::bigint, $2::bigint, $3::bigint, $4, $5::date)`,
            [studentId, targetBatchId, targetSectionId, targetStatus, targetJoined]
          );
          auditEntries.push({
            field: 'academic_batch',
            oldVal: null,
            newVal: batchRow ? batchRow.batch_name : String(targetBatchId),
          });
        }
      }

      // 5. Write audit log entries for every changed field
      const adminIdNum = Number(adminUser.id);
      const validAdminId = !isNaN(adminIdNum) && adminIdNum > 0 ? adminIdNum : null;
      for (const entry of auditEntries) {
        await client.query(
          `INSERT INTO student_profile_audit_logs (
             student_id, changed_by_user_id, changed_by_role, changed_by_name,
             change_source, field_name, old_value, new_value, reason
           ) VALUES ($1::bigint, $2::bigint, 'admin', $3, 'ADMIN_UPDATE', $4, $5, $6, $7)`,
          [
            studentId,
            validAdminId,
            adminUser.username || 'admin',
            entry.field,
            entry.oldVal,
            entry.newVal,
            reason,
          ]
        );
      }

      await client.query('COMMIT');

      const refreshed = await pgStudentRepository.findStudentById(studentId);
      return {
        updatedFieldsCount: auditEntries.length,
        updatedFields: auditEntries.map((e) => e.field),
        student: refreshed,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Admin academic update failed (rolled back):', error);
      if (error instanceof ApiError) throw error;
      throw ApiError.internal('Failed to update academic details.');
    } finally {
      client.release();
    }
  },
};
