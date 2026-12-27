import { query } from '../config/database';
import {
  IStudentListItem,
  IStudentProfileDetails,
  IStudentListFilters,
} from '../interfaces/db.interface';

export const pgStudentRepository = {
  /**
   * Fetches paginated student list joined with academic enrollment hierarchy.
   */
  findStudents: async (
    filters: IStudentListFilters
  ): Promise<{ students: IStudentListItem[]; total: number; page: number; limit: number; totalPages: number }> => {
    const conditions: string[] = [];
    const countParams: any[] = [];
    let idx = 1;

    if (filters.search && filters.search.trim()) {
      countParams.push(`%${filters.search.trim()}%`);
      conditions.push(
        `(s.full_name ILIKE $${idx} OR s.hall_ticket_number ILIKE $${idx} OR COALESCE(s.email, '') ILIKE $${idx} OR COALESCE(s.phone_number, '') ILIKE $${idx})`
      );
      idx++;
    }

    if (filters.departmentId) {
      countParams.push(filters.departmentId);
      conditions.push(`d.id = $${idx}::bigint`);
      idx++;
    }

    if (filters.programId) {
      countParams.push(filters.programId);
      conditions.push(`p.id = $${idx}::bigint`);
      idx++;
    }

    if (filters.batchId) {
      countParams.push(filters.batchId);
      conditions.push(`b.id = $${idx}::bigint`);
      idx++;
    }

    if (filters.sectionId) {
      countParams.push(filters.sectionId);
      conditions.push(`sec.id = $${idx}::bigint`);
      idx++;
    }

    if (filters.semesterId) {
      countParams.push(filters.semesterId);
      conditions.push(`s.current_semester_id = $${idx}::bigint`);
      idx++;
    }

    if (filters.status && filters.status.trim()) {
      countParams.push(filters.status.trim().toUpperCase());
      conditions.push(`UPPER(COALESCE(sae.enrollment_status, s.academic_status, 'ACTIVE')) = $${idx}`);
      idx++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Total count query
    const countSql = `
      SELECT COUNT(DISTINCT s.id) AS total
      FROM students s
      LEFT JOIN student_academic_enrollments sae ON sae.student_id = s.id
      LEFT JOIN academic_batches b ON sae.academic_batch_id = b.id
      LEFT JOIN programs p ON b.program_id = p.id
      LEFT JOIN departments d ON p.department_id = d.id
      LEFT JOIN sections sec ON sae.section_id = sec.id
      ${whereClause}
    `;

    const countRes = await query<{ total: string }>(countSql, countParams);
    const total = parseInt(countRes.rows[0]?.total || '0', 10);

    const page = Math.max(1, Number(filters.page || 1));
    const limit = Math.min(100, Math.max(1, Number(filters.limit || 20)));
    const totalPages = total > 0 ? Math.ceil(total / limit) : 0;
    const offset = (page - 1) * limit;

    // Data query with pagination
    const dataParams = [...countParams, limit, offset];
    const limitIdx = idx++;
    const offsetIdx = idx++;

    const sortMap: Record<string, string> = {
      hallTicketNumber: 's.hall_ticket_number',
      name: 's.full_name',
      batch: 'b.batch_name',
      status: 'COALESCE(sae.enrollment_status, s.academic_status)',
      createdAt: 's.created_at',
    };
    const sortColumn = (filters.sortBy && sortMap[filters.sortBy]) || 's.hall_ticket_number';
    const sortDir = filters.sortOrder === 'desc' ? 'DESC' : 'ASC';

    const dataSql = `
      SELECT 
        s.id::text AS id,
        s.hall_ticket_number AS "hallTicketNumber",
        s.full_name AS "name",
        s.email,
        s.phone_number AS "phoneNumber",
        s.gender,
        s.date_of_birth::text AS "dateOfBirth",
        d.id::text AS "departmentId",
        d.department_code AS "departmentCode",
        d.department_name AS "departmentName",
        p.id::text AS "programId",
        p.program_code AS "programCode",
        p.program_name AS "programName",
        b.id::text AS "batchId",
        b.batch_name AS "batchName",
        sec.id::text AS "sectionId",
        sec.section_name AS "sectionName",
        COALESCE(sae.enrollment_status, s.academic_status, 'ACTIVE') AS "enrollmentStatus",
        sae.joined_date::text AS "joinedDate"
      FROM students s
      LEFT JOIN student_academic_enrollments sae ON sae.student_id = s.id
      LEFT JOIN academic_batches b ON sae.academic_batch_id = b.id
      LEFT JOIN programs p ON b.program_id = p.id
      LEFT JOIN departments d ON p.department_id = d.id
      LEFT JOIN sections sec ON sae.section_id = sec.id
      ${whereClause}
      ORDER BY ${sortColumn} ${sortDir} NULLS LAST, s.id ASC
      LIMIT $${limitIdx} OFFSET $${offsetIdx}
    `;

    const dataRes = await query<IStudentListItem>(dataSql, dataParams);

    return {
      students: dataRes.rows,
      total,
      page,
      limit,
      totalPages,
    };
  },

  /**
   * Retrieves single student profile with full enrollment and academic information.
   * Identifier can be student ID or hall ticket number.
   */
  findStudentById: async (identifier: string): Promise<IStudentProfileDetails | null> => {
    const sql = `
      SELECT 
        s.id::text AS id,
        s.hall_ticket_number AS "hallTicketNumber",
        s.full_name AS "name",
        s.gender,
        s.date_of_birth::text AS "dateOfBirth",
        s.email,
        COALESCE(NULLIF(s.phone_number, ''), NULLIF(s.mobile, '')) AS "phoneNumber",
        s.father_name AS "fatherName",
        s.mother_name AS "motherName",
        s.parent_phone AS "parentPhone",
        s.address,
        s.aadhaar_number AS "aadhaarNumber",
        s.abc_id AS "abcId",
        s.branch,
        s.admission_year AS "admissionYear",
        s.admission_type AS "admissionType",
        s.admission_number AS "admissionNumber",
        s.ssc_percentage::float AS "sscPercentage",
        s.inter_percentage::float AS "interPercentage",
        s.previous_percentage::float AS "previousPercentage",
        s.blood_group AS "bloodGroup",
        s.category,
        s.religion,
        s.caste,
        s.nationality,
        s.photo_url AS "photoUrl",
        s.emergency_contact AS "emergencyContact",
        s.profile_updated_at::text AS "profileUpdatedAt",
        s.academic_status AS "academicStatus",
        s.year,
        s.current_semester_id::text AS "currentSemesterId",
        sem.semester_name AS "currentSemesterName",
        COALESCE(s.extra_data, '{}'::jsonb) AS "extraData",
        s.created_at::text AS "createdAt",
        s.updated_at::text AS "updatedAt",
        d.id::text AS "departmentId",
        d.department_code AS "departmentCode",
        d.department_name AS "departmentName",
        p.id::text AS "programId",
        p.program_code AS "programCode",
        p.program_name AS "programName",
        p.degree,
        p.duration_years AS "durationYears",
        b.id::text AS "batchId",
        b.batch_name AS "batchName",
        b.start_year AS "batchStartYear",
        b.expected_completion_year AS "batchExpectedCompletionYear",
        sec.id::text AS "sectionId",
        COALESCE(sec.section_name, s.section) AS "sectionName",
        COALESCE(sae.enrollment_status, s.academic_status, 'ACTIVE') AS "enrollmentStatus",
        sae.joined_date::text AS "joinedDate"
      FROM students s
      LEFT JOIN student_academic_enrollments sae ON sae.student_id = s.id
      LEFT JOIN academic_batches b ON sae.academic_batch_id = b.id
      LEFT JOIN programs p ON b.program_id = p.id
      LEFT JOIN departments d ON p.department_id = d.id
      LEFT JOIN sections sec ON sae.section_id = sec.id
      LEFT JOIN semesters sem ON s.current_semester_id = sem.id
      WHERE (
        CASE 
          WHEN $1 ~ '^[0-9]+$' THEN s.id = $1::bigint OR UPPER(s.hall_ticket_number) = UPPER($1)
          ELSE UPPER(s.hall_ticket_number) = UPPER($1)
        END
      )
      LIMIT 1
    `;

    const res = await query<IStudentProfileDetails>(sql, [identifier.trim()]);
    const student = res.rows[0] || null;
    if (!student) return null;

    // Fetch real PostgreSQL attendance summary (zero fake data)
    try {
      const attRes = await query<{
        subject_id: string;
        subject_code: string;
        subject_name: string;
        total: string;
        present: string;
        absent: string;
        late: string;
        excused: string;
      }>(
        `SELECT
          sub.id::text AS subject_id,
          sub.subject_code,
          sub.subject_name,
          COUNT(*)::text AS total,
          COUNT(*) FILTER (WHERE UPPER(ar.status) IN ('PRESENT', 'LATE'))::text AS present,
          COUNT(*) FILTER (WHERE UPPER(ar.status) = 'ABSENT')::text AS absent,
          COUNT(*) FILTER (WHERE UPPER(ar.status) = 'LATE')::text AS late,
          COUNT(*) FILTER (WHERE UPPER(ar.status) = 'EXCUSED')::text AS excused
         FROM attendance_records ar
         JOIN attendance_sessions sess ON ar.attendance_session_id = sess.id
         JOIN subjects sub ON sess.subject_id = sub.id
         WHERE ar.student_id = $1::bigint
         GROUP BY sub.id, sub.subject_code, sub.subject_name
         ORDER BY sub.subject_code ASC`,
        [student.id]
      );

      let total = 0;
      let present = 0;
      let absent = 0;
      let late = 0;
      let excused = 0;
      const subjectWise = attRes.rows.map((r) => {
        const t = Number(r.total);
        const p = Number(r.present);
        total += t;
        present += p;
        absent += Number(r.absent);
        late += Number(r.late);
        excused += Number(r.excused);
        return {
          subjectId: r.subject_id,
          subjectCode: r.subject_code,
          subjectName: r.subject_name,
          total: t,
          present: p,
          percentage: t > 0 ? Math.round((p / t) * 1000) / 10 : 0,
        };
      });

      student.attendanceSummary = {
        total,
        present,
        absent,
        late,
        excused,
        percentage: total > 0 ? Math.round((present / total) * 1000) / 10 : null,
        subjectWise,
      };
    } catch {
      student.attendanceSummary = {
        total: 0,
        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
        percentage: null,
        subjectWise: [],
      };
    }

    return student;
  },

  /**
   * Direct count of student records in database.
   */
  getStudentCount: async (): Promise<number> => {
    const res = await query<{ count: string }>('SELECT COUNT(*) AS count FROM students');
    return parseInt(res.rows[0]?.count || '0', 10);
  },

  /**
   * Direct count of academic enrollment records in database.
   */
  getEnrollmentCount: async (): Promise<number> => {
    const res = await query<{ count: string }>('SELECT COUNT(*) AS count FROM student_academic_enrollments');
    return parseInt(res.rows[0]?.count || '0', 10);
  },
};
