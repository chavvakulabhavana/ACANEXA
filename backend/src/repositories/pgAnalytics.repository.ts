import { query } from '../config/database';
import { logger } from '../utils/logger';

export interface AnalyticsFilter {
  departmentId?: number;
  programId?: number;
  academicBatchId?: number;
  semesterId?: number;
  academicSessionId?: number;
  examinationId?: number;
}

export interface OverviewAnalyticsResult {
  totalStudents: number;
  studentsWithResults: number;
  totalExaminations: number;
  totalSubjects: number;
  passedStudents: number;
  failedStudents: number;
  passPercentage: number | null;
  averageSGPA: number | null;
  averageCGPA: number | null;
  cgpaDistribution: Record<string, number>;
  backlogDistribution: {
    zeroBacklogs: number;
    oneBacklog: number;
    twoBacklogs: number;
    threeOrMoreBacklogs: number;
    totalBacklogStudents: number;
  };
}

export interface DepartmentAnalyticsRow {
  departmentId: number;
  departmentCode: string;
  departmentName: string;
  totalStudents: number;
  studentsWithResults: number;
  passedStudents: number;
  failedStudents: number;
  passPercentage: number | null;
  averageSGPA: number | null;
  averageCGPA: number | null;
}

export interface SubjectPerformanceRow {
  subjectId: number;
  subjectCode: string;
  subjectName: string;
  appeared: number;
  passed: number;
  failed: number;
  absent: number;
  passPercentage: number | null;
  averageInternalMarks: number | null;
  averageExternalMarks: number | null;
  averageTotalMarks: number | null;
  gradeDistribution: Record<string, number>;
}

export interface ExaminationPerformanceResult {
  examination: {
    id: number;
    examName: string;
    examType: string;
    examDate: string | null;
    status: string;
    semesterName: string;
    sessionName: string;
  };
  totalAppeared: number;
  passedCount: number;
  failedCount: number;
  passPercentage: number | null;
  averageSGPA: number | null;
  gradeDistribution: Record<string, number>;
  subjects: SubjectPerformanceRow[];
}

export const pgAnalyticsRepository = {
  /**
   * Get college-wide overview metrics with filters
   */
  async getOverviewAnalytics(filters: AnalyticsFilter): Promise<OverviewAnalyticsResult> {
    // 1. Build filter conditions for student-enrollment hierarchy
    const studentConditions: string[] = ['1=1'];
    const studentParams: any[] = [];
    let pIdx = 1;

    if (filters.departmentId) {
      studentConditions.push(`p.department_id = $${pIdx++}`);
      studentParams.push(filters.departmentId);
    }
    if (filters.programId) {
      studentConditions.push(`ab.program_id = $${pIdx++}`);
      studentParams.push(filters.programId);
    }
    if (filters.academicBatchId) {
      studentConditions.push(`sae.academic_batch_id = $${pIdx++}`);
      studentParams.push(filters.academicBatchId);
    }

    // Total Students matching academic filter
    const totalStudentsSql = `
      SELECT COUNT(DISTINCT s.id) AS count
      FROM students s
      LEFT JOIN student_academic_enrollments sae ON s.id = sae.student_id
      LEFT JOIN academic_batches ab ON sae.academic_batch_id = ab.id
      LEFT JOIN programs p ON ab.program_id = p.id
      WHERE ${studentConditions.join(' AND ')}
    `;
    const totalStudentsRes = await query(totalStudentsSql, studentParams);
    const totalStudents = parseInt(totalStudentsRes.rows[0]?.count || '0', 10);

    // Total Examinations count
    const totalExamsRes = await query(`SELECT COUNT(*) AS count FROM examinations WHERE status != 'CANCELLED'`);
    const totalExaminations = parseInt(totalExamsRes.rows[0]?.count || '0', 10);

    // Total Subjects count
    const totalSubjectsRes = await query(`SELECT COUNT(*) AS count FROM subjects`);
    const totalSubjects = parseInt(totalSubjectsRes.rows[0]?.count || '0', 10);

    // 2. Build filter conditions for student_semester_results
    const ssrConditions: string[] = ['1=1'];
    const ssrParams: any[] = [];
    let ssrIdx = 1;

    if (filters.departmentId) {
      ssrConditions.push(`p.department_id = $${ssrIdx++}`);
      ssrParams.push(filters.departmentId);
    }
    if (filters.programId) {
      ssrConditions.push(`ab.program_id = $${ssrIdx++}`);
      ssrParams.push(filters.programId);
    }
    if (filters.academicBatchId) {
      ssrConditions.push(`sae.academic_batch_id = $${ssrIdx++}`);
      ssrParams.push(filters.academicBatchId);
    }
    if (filters.semesterId) {
      ssrConditions.push(`ssr.semester_id = $${ssrIdx++}`);
      ssrParams.push(filters.semesterId);
    }
    if (filters.academicSessionId) {
      ssrConditions.push(`ssr.academic_session_id = $${ssrIdx++}`);
      ssrParams.push(filters.academicSessionId);
    }
    if (filters.examinationId) {
      ssrConditions.push(`ssr.examination_id = $${ssrIdx++}`);
      ssrParams.push(filters.examinationId);
    }

    const ssrWhere = ssrConditions.join(' AND ');

    // Metrics query over student_semester_results
    const metricsSql = `
      SELECT 
        COUNT(DISTINCT ssr.student_id) AS "studentsWithResults",
        COUNT(DISTINCT ssr.student_id) FILTER (WHERE ssr.overall_result = 'PASS') AS "passedStudents",
        COUNT(DISTINCT ssr.student_id) FILTER (WHERE ssr.overall_result = 'FAIL') AS "failedStudents",
        ROUND(AVG(ssr.sgpa)::numeric, 2)::float AS "averageSGPA",
        ROUND(AVG(ssr.cgpa)::numeric, 2)::float AS "averageCGPA",
        COUNT(DISTINCT ssr.student_id) FILTER (WHERE ssr.cgpa >= 9.0 AND ssr.cgpa <= 10.0) AS "cgpa9To10",
        COUNT(DISTINCT ssr.student_id) FILTER (WHERE ssr.cgpa >= 8.0 AND ssr.cgpa < 9.0) AS "cgpa8To9",
        COUNT(DISTINCT ssr.student_id) FILTER (WHERE ssr.cgpa >= 7.0 AND ssr.cgpa < 8.0) AS "cgpa7To8",
        COUNT(DISTINCT ssr.student_id) FILTER (WHERE ssr.cgpa >= 6.0 AND ssr.cgpa < 7.0) AS "cgpa6To7",
        COUNT(DISTINCT ssr.student_id) FILTER (WHERE ssr.cgpa < 6.0 AND ssr.cgpa >= 0.0) AS "cgpaBelow6"
      FROM student_semester_results ssr
      JOIN students s ON ssr.student_id = s.id
      LEFT JOIN student_academic_enrollments sae ON s.id = sae.student_id
      LEFT JOIN academic_batches ab ON sae.academic_batch_id = ab.id
      LEFT JOIN programs p ON ab.program_id = p.id
      WHERE ${ssrWhere}
    `;
    const metricsRes = await query(metricsSql, ssrParams);
    const m = metricsRes.rows[0] || {};

    const studentsWithResults = parseInt(m.studentsWithResults || '0', 10);
    const passedStudents = parseInt(m.passedStudents || '0', 10);
    const failedStudents = parseInt(m.failedStudents || '0', 10);
    const averageSGPA = m.averageSGPA != null ? Number(m.averageSGPA) : null;
    const averageCGPA = m.averageCGPA != null ? Number(m.averageCGPA) : null;

    const passPercentage =
      studentsWithResults > 0
        ? Math.round(((passedStudents * 100.0) / studentsWithResults) * 100) / 100
        : null;

    const cgpaDistribution: Record<string, number> = {
      '9.0 - 10.0': parseInt(m.cgpa9To10 || '0', 10),
      '8.0 - 8.99': parseInt(m.cgpa8To9 || '0', 10),
      '7.0 - 7.99': parseInt(m.cgpa7To8 || '0', 10),
      '6.0 - 6.99': parseInt(m.cgpa6To7 || '0', 10),
      '< 6.0': parseInt(m.cgpaBelow6 || '0', 10),
    };

    // 3. Active Backlogs Calculation using Latest Attempt per (student, subject)
    const backlogSql = `
      WITH latest_attempts AS (
        SELECT 
          er.student_id,
          er.subject_id,
          er.result_status,
          ROW_NUMBER() OVER (
            PARTITION BY er.student_id, er.subject_id 
            ORDER BY COALESCE(e.exam_date, e.created_at::date) DESC, er.attempt_number DESC, er.id DESC
          ) AS rank
        FROM exam_results er
        JOIN examinations e ON er.examination_id = e.id
        JOIN students s ON er.student_id = s.id
        LEFT JOIN student_academic_enrollments sae ON s.id = sae.student_id
        LEFT JOIN academic_batches ab ON sae.academic_batch_id = ab.id
        LEFT JOIN programs p ON ab.program_id = p.id
        WHERE ${studentConditions.join(' AND ')}
      ),
      student_backlog_counts AS (
        SELECT 
          student_id,
          COUNT(*) FILTER (WHERE result_status IN ('FAIL', 'ABSENT', 'WITHHELD')) AS active_backlogs
        FROM latest_attempts
        WHERE rank = 1
        GROUP BY student_id
      )
      SELECT 
        COUNT(*) FILTER (WHERE active_backlogs = 0) AS "zeroBacklogs",
        COUNT(*) FILTER (WHERE active_backlogs = 1) AS "oneBacklog",
        COUNT(*) FILTER (WHERE active_backlogs = 2) AS "twoBacklogs",
        COUNT(*) FILTER (WHERE active_backlogs >= 3) AS "threeOrMoreBacklogs",
        COUNT(*) FILTER (WHERE active_backlogs > 0) AS "totalBacklogStudents"
      FROM student_backlog_counts
    `;
    const backlogRes = await query(backlogSql, studentParams);
    const b = backlogRes.rows[0] || {};

    const backlogDistribution = {
      zeroBacklogs: parseInt(b.zeroBacklogs || '0', 10),
      oneBacklog: parseInt(b.oneBacklog || '0', 10),
      twoBacklogs: parseInt(b.twoBacklogs || '0', 10),
      threeOrMoreBacklogs: parseInt(b.threeOrMoreBacklogs || '0', 10),
      totalBacklogStudents: parseInt(b.totalBacklogStudents || '0', 10),
    };

    return {
      totalStudents,
      studentsWithResults,
      totalExaminations,
      totalSubjects,
      passedStudents,
      failedStudents,
      passPercentage,
      averageSGPA,
      averageCGPA,
      cgpaDistribution,
      backlogDistribution,
    };
  },

  /**
   * Get department-level analytics breakdown
   */
  async getDepartmentAnalytics(filters?: { departmentId?: number }): Promise<DepartmentAnalyticsRow[]> {
    const conditions: string[] = ['1=1'];
    const params: any[] = [];
    if (filters?.departmentId) {
      conditions.push(`d.id = $1`);
      params.push(filters.departmentId);
    }

    const sql = `
      SELECT 
        d.id AS "departmentId",
        d.department_code AS "departmentCode",
        d.department_name AS "departmentName",
        COUNT(DISTINCT s.id) AS "totalStudents",
        COUNT(DISTINCT ssr.student_id) AS "studentsWithResults",
        COUNT(DISTINCT ssr.student_id) FILTER (WHERE ssr.overall_result = 'PASS') AS "passedStudents",
        COUNT(DISTINCT ssr.student_id) FILTER (WHERE ssr.overall_result = 'FAIL') AS "failedStudents",
        ROUND(AVG(ssr.sgpa)::numeric, 2)::float AS "averageSGPA",
        ROUND(AVG(ssr.cgpa)::numeric, 2)::float AS "averageCGPA"
      FROM departments d
      LEFT JOIN programs p ON p.department_id = d.id
      LEFT JOIN academic_batches ab ON ab.program_id = p.id
      LEFT JOIN student_academic_enrollments sae ON sae.academic_batch_id = ab.id
      LEFT JOIN students s ON sae.student_id = s.id
      LEFT JOIN student_semester_results ssr ON ssr.student_id = s.id
      WHERE ${conditions.join(' AND ')}
      GROUP BY d.id, d.department_code, d.department_name
      ORDER BY d.department_name ASC
    `;
    const res = await query(sql, params);

    return res.rows.map((r: any) => {
      const studentsWithResults = parseInt(r.studentsWithResults || '0', 10);
      const passedStudents = parseInt(r.passedStudents || '0', 10);
      const failedStudents = parseInt(r.failedStudents || '0', 10);
      const passPercentage =
        studentsWithResults > 0
          ? Math.round(((passedStudents * 100.0) / studentsWithResults) * 100) / 100
          : null;

      return {
        departmentId: Number(r.departmentId),
        departmentCode: r.departmentCode,
        departmentName: r.departmentName,
        totalStudents: parseInt(r.totalStudents || '0', 10),
        studentsWithResults,
        passedStudents,
        failedStudents,
        passPercentage,
        averageSGPA: r.averageSGPA != null ? Number(r.averageSGPA) : null,
        averageCGPA: r.averageCGPA != null ? Number(r.averageCGPA) : null,
      };
    });
  },

  /**
   * Get comprehensive performance analytics for a single examination
   */
  async getExaminationPerformance(examinationId: number): Promise<ExaminationPerformanceResult | null> {
    // 1. Fetch examination metadata
    const examSql = `
      SELECT 
        e.id,
        e.exam_name AS "examName",
        e.exam_type AS "examType",
        e.exam_date AS "examDate",
        e.status,
        sem.semester_name AS "semesterName",
        sess.session_name AS "sessionName"
      FROM examinations e
      JOIN semesters sem ON e.semester_id = sem.id
      JOIN academic_sessions sess ON e.academic_session_id = sess.id
      WHERE e.id = $1
    `;
    const examRes = await query(examSql, [examinationId]);
    if (examRes.rows.length === 0) {
      return null;
    }
    const exam = examRes.rows[0];

    // 2. Examination-wide metrics from student_semester_results
    const examMetricsSql = `
      SELECT 
        COUNT(DISTINCT ssr.student_id) AS "totalAppeared",
        COUNT(DISTINCT ssr.student_id) FILTER (WHERE ssr.overall_result = 'PASS') AS "passedCount",
        COUNT(DISTINCT ssr.student_id) FILTER (WHERE ssr.overall_result = 'FAIL') AS "failedCount",
        ROUND(AVG(ssr.sgpa)::numeric, 2)::float AS "averageSGPA"
      FROM student_semester_results ssr
      WHERE ssr.examination_id = $1
    `;
    const examMetricsRes = await query(examMetricsSql, [examinationId]);
    const em = examMetricsRes.rows[0] || {};
    const totalAppeared = parseInt(em.totalAppeared || '0', 10);
    const passedCount = parseInt(em.passedCount || '0', 10);
    const failedCount = parseInt(em.failedCount || '0', 10);
    const averageSGPA = em.averageSGPA != null ? Number(em.averageSGPA) : null;
    const passPercentage =
      totalAppeared > 0
        ? Math.round(((passedCount * 100.0) / totalAppeared) * 100) / 100
        : null;

    // 3. Overall Grade Distribution for this examination
    const gradeSql = `
      SELECT 
        COALESCE(er.grade, 'NO_GRADE') AS grade,
        COUNT(er.id) AS count
      FROM exam_results er
      WHERE er.examination_id = $1
      GROUP BY er.grade
      ORDER BY grade ASC
    `;
    const gradeRes = await query(gradeSql, [examinationId]);
    const gradeDistribution: Record<string, number> = {};
    gradeRes.rows.forEach((r: any) => {
      gradeDistribution[r.grade] = parseInt(r.count, 10);
    });

    // 4. Subject-by-Subject performance analytics
    const subjectSql = `
      SELECT 
        sub.id AS "subjectId",
        sub.subject_code AS "subjectCode",
        sub.subject_name AS "subjectName",
        COUNT(er.id) AS appeared,
        COUNT(er.id) FILTER (WHERE er.result_status = 'PASS') AS passed,
        COUNT(er.id) FILTER (WHERE er.result_status = 'FAIL') AS failed,
        COUNT(er.id) FILTER (WHERE er.result_status = 'ABSENT') AS absent,
        ROUND(AVG(er.internal_marks)::numeric, 2)::float AS "averageInternalMarks",
        ROUND(AVG(er.external_marks)::numeric, 2)::float AS "averageExternalMarks",
        ROUND(AVG(er.total_marks)::numeric, 2)::float AS "averageTotalMarks"
      FROM exam_results er
      JOIN subjects sub ON er.subject_id = sub.id
      WHERE er.examination_id = $1
      GROUP BY sub.id, sub.subject_code, sub.subject_name
      ORDER BY sub.subject_code ASC
    `;
    const subjectRes = await query(subjectSql, [examinationId]);

    // 5. Subject grade breakdowns
    const subjectGradesSql = `
      SELECT 
        er.subject_id AS "subjectId",
        COALESCE(er.grade, 'NO_GRADE') AS grade,
        COUNT(er.id) AS count
      FROM exam_results er
      WHERE er.examination_id = $1
      GROUP BY er.subject_id, er.grade
    `;
    const subjectGradesRes = await query(subjectGradesSql, [examinationId]);
    const subjectGradesMap: Record<number, Record<string, number>> = {};
    subjectGradesRes.rows.forEach((r: any) => {
      const sId = Number(r.subjectId);
      if (!subjectGradesMap[sId]) subjectGradesMap[sId] = {};
      subjectGradesMap[sId][r.grade] = parseInt(r.count, 10);
    });

    const subjects: SubjectPerformanceRow[] = subjectRes.rows.map((s: any) => {
      const sAppeared = parseInt(s.appeared || '0', 10);
      const sPassed = parseInt(s.passed || '0', 10);
      const sFailed = parseInt(s.failed || '0', 10);
      const sAbsent = parseInt(s.absent || '0', 10);
      const sPassPercentage =
        sAppeared > 0 ? Math.round(((sPassed * 100.0) / sAppeared) * 100) / 100 : null;

      return {
        subjectId: Number(s.subjectId),
        subjectCode: s.subjectCode,
        subjectName: s.subjectName,
        appeared: sAppeared,
        passed: sPassed,
        failed: sFailed,
        absent: sAbsent,
        passPercentage: sPassPercentage,
        averageInternalMarks: s.averageInternalMarks != null ? Number(s.averageInternalMarks) : null,
        averageExternalMarks: s.averageExternalMarks != null ? Number(s.averageExternalMarks) : null,
        averageTotalMarks: s.averageTotalMarks != null ? Number(s.averageTotalMarks) : null,
        gradeDistribution: subjectGradesMap[Number(s.subjectId)] || {},
      };
    });

    return {
      examination: {
        id: Number(exam.id),
        examName: exam.examName,
        examType: exam.examType,
        examDate: exam.examDate,
        status: exam.status,
        semesterName: exam.semesterName,
        sessionName: exam.sessionName,
      },
      totalAppeared,
      passedCount,
      failedCount,
      passPercentage,
      averageSGPA,
      gradeDistribution,
      subjects,
    };
  },

  /**
   * Resolves the target academic session (explicit ID, active session, or latest session).
   */
  async resolveAcademicSession(academicSessionId?: number): Promise<{
    id: number;
    sessionName: string;
    startYear: number;
    isActive: boolean;
  }> {
    let row: any;
    if (academicSessionId) {
      const r = await query(
        'SELECT id, session_name, start_date, is_active FROM academic_sessions WHERE id = $1::bigint LIMIT 1',
        [academicSessionId]
      );
      row = r.rows[0];
    }
    if (!row) {
      const r = await query(
        'SELECT id, session_name, start_date, is_active FROM academic_sessions ORDER BY is_active DESC, start_date DESC, id DESC LIMIT 1'
      );
      row = r.rows[0];
    }
    if (!row) {
      const yr = new Date().getFullYear();
      return { id: 0, sessionName: `${yr}-${yr + 1}`, startYear: yr, isActive: true };
    }
    const m = String(row.session_name || '').match(/(19|20)\d{2}/);
    const startYear = m
      ? parseInt(m[0], 10)
      : row.start_date
        ? new Date(row.start_date).getFullYear()
        : new Date().getFullYear();
    return {
      id: Number(row.id),
      sessionName: String(row.session_name),
      startYear,
      isActive: Boolean(row.is_active),
    };
  },

  /**
   * Dynamic, session-aware Year-Wise analytics breakdown.
   * Uses admission_year -> academic_batches.start_year -> Hall Ticket prefix (validated).
   * Accounts for program duration, lateral entry, graduation status, invalid HTs, and mismatches.
   */
  async getYearWiseAnalytics(filters?: {
    departmentId?: number;
    academicSessionId?: number;
  }): Promise<any> {
    const session = await this.resolveAcademicSession(filters?.academicSessionId);
    const params: any[] = [session.startYear];
    const deptConditions: string[] = ['1=1'];
    if (filters?.departmentId) {
      params.push(filters.departmentId);
      deptConditions.push(`p.department_id = $${params.length}::bigint`);
    }

    const sql = `
      WITH student_base AS (
        SELECT
          s.id AS student_id,
          s.hall_ticket_number,
          s.full_name,
          s.admission_year AS stored_admission_year,
          ab.start_year AS batch_start_year,
          ab.batch_name,
          COALESCE(p.duration_years, 4) AS program_duration,
          UPPER(COALESCE(sae.enrollment_status, s.academic_status, 'ACTIVE')) AS effective_status,
          (LOWER(COALESCE(s.admission_type, '')) ~ '(lateral|\\ble\\b|ecet)') AS is_lateral,
          CASE
            WHEN s.hall_ticket_number ~ '^[0-9]{2}[A-Za-z]'
              AND (2000 + CAST(LEFT(s.hall_ticket_number, 2) AS integer)) BETWEEN 1990 AND ($1::int + 1)
            THEN 2000 + CAST(LEFT(s.hall_ticket_number, 2) AS integer)
            ELSE NULL
          END AS ht_admission_year,
          CASE
            WHEN s.admission_year IS NOT NULL AND s.admission_year BETWEEN 1990 AND ($1::int + 1) THEN s.admission_year
            WHEN ab.start_year IS NOT NULL AND ab.start_year BETWEEN 1990 AND ($1::int + 1) THEN ab.start_year
            WHEN s.hall_ticket_number ~ '^[0-9]{2}[A-Za-z]'
              AND (2000 + CAST(LEFT(s.hall_ticket_number, 2) AS integer)) BETWEEN 1990 AND ($1::int + 1)
            THEN 2000 + CAST(LEFT(s.hall_ticket_number, 2) AS integer)
            ELSE NULL
          END AS effective_admission_year
        FROM students s
        LEFT JOIN student_academic_enrollments sae ON s.id = sae.student_id
        LEFT JOIN academic_batches ab ON sae.academic_batch_id = ab.id
        LEFT JOIN programs p ON ab.program_id = p.id
        WHERE ${deptConditions.join(' AND ')}
      ),
      student_years AS (
        SELECT
          student_id,
          program_duration,
          effective_admission_year,
          ht_admission_year,
          (
            ht_admission_year IS NOT NULL
            AND (
              (stored_admission_year IS NOT NULL AND stored_admission_year <> ht_admission_year)
              OR (batch_start_year IS NOT NULL AND batch_start_year <> ht_admission_year)
            )
          ) AS has_mismatch,
          CASE
            WHEN effective_admission_year IS NULL THEN 'UNCLASSIFIED'
            WHEN effective_status = 'GRADUATED' THEN 'GRADUATED'
            WHEN (($1::int - effective_admission_year + 1) + CASE WHEN is_lateral THEN 1 ELSE 0 END) > program_duration THEN 'GRADUATED'
            WHEN (($1::int - effective_admission_year + 1) + CASE WHEN is_lateral THEN 1 ELSE 0 END) < 1 THEN 'UNCLASSIFIED'
            ELSE 'ACTIVE_YEAR'
          END AS classification,
          CASE
            WHEN effective_admission_year IS NULL THEN NULL
            WHEN effective_status = 'GRADUATED' THEN 0
            WHEN (($1::int - effective_admission_year + 1) + CASE WHEN is_lateral THEN 1 ELSE 0 END) > program_duration THEN 0
            WHEN (($1::int - effective_admission_year + 1) + CASE WHEN is_lateral THEN 1 ELSE 0 END) < 1 THEN NULL
            ELSE (($1::int - effective_admission_year + 1) + CASE WHEN is_lateral THEN 1 ELSE 0 END)
          END AS year_number
        FROM student_base
      ),
      latest_subject_attempts AS (
        SELECT
          er.student_id,
          er.subject_id,
          er.result_status,
          ROW_NUMBER() OVER (
            PARTITION BY er.student_id, er.subject_id
            ORDER BY COALESCE(e.exam_date, e.created_at::date) DESC, er.attempt_number DESC, er.id DESC
          ) AS rank
        FROM exam_results er
        JOIN examinations e ON er.examination_id = e.id
      ),
      student_backlogs AS (
        SELECT
          student_id,
          COUNT(*) FILTER (WHERE result_status IN ('FAIL', 'ABSENT', 'WITHHELD')) AS active_backlogs
        FROM latest_subject_attempts
        WHERE rank = 1
        GROUP BY student_id
      ),
      student_latest_sem_result AS (
        SELECT
          ssr.student_id,
          ssr.sgpa,
          ssr.cgpa,
          ssr.overall_result,
          ROW_NUMBER() OVER (
            PARTITION BY ssr.student_id
            ORDER BY ssr.created_at DESC, ssr.id DESC
          ) AS rank
        FROM student_semester_results ssr
      )
      SELECT
        sy.classification,
        sy.year_number AS "yearNumber",
        COUNT(DISTINCT sy.student_id)::int AS "totalStudents",
        COUNT(DISTINCT sy.student_id) FILTER (WHERE sy.has_mismatch)::int AS "mismatchStudents",
        COUNT(DISTINCT slsr.student_id)::int AS "studentsWithResults",
        COUNT(DISTINCT slsr.student_id) FILTER (WHERE slsr.overall_result = 'PASS' AND COALESCE(sb.active_backlogs, 0) = 0)::int AS "passedStudents",
        COUNT(DISTINCT slsr.student_id) FILTER (WHERE slsr.overall_result = 'FAIL' OR COALESCE(sb.active_backlogs, 0) > 0)::int AS "failedStudents",
        ROUND(AVG(slsr.sgpa)::numeric, 2)::float AS "averageSGPA",
        ROUND(AVG(slsr.cgpa)::numeric, 2)::float AS "averageCGPA",
        COUNT(DISTINCT slsr.student_id) FILTER (WHERE COALESCE(sb.active_backlogs, 0) = 0)::int AS "zeroBacklogs",
        COUNT(DISTINCT slsr.student_id) FILTER (WHERE sb.active_backlogs = 1)::int AS "oneBacklog",
        COUNT(DISTINCT slsr.student_id) FILTER (WHERE sb.active_backlogs = 2)::int AS "twoBacklogs",
        COUNT(DISTINCT slsr.student_id) FILTER (WHERE sb.active_backlogs >= 3)::int AS "threeOrMoreBacklogs",
        COUNT(DISTINCT slsr.student_id) FILTER (WHERE slsr.cgpa >= 9.0 AND slsr.cgpa <= 10.0)::int AS "gradeO",
        COUNT(DISTINCT slsr.student_id) FILTER (WHERE slsr.cgpa >= 8.0 AND slsr.cgpa < 9.0)::int AS "gradeAPlus",
        COUNT(DISTINCT slsr.student_id) FILTER (WHERE slsr.cgpa >= 7.0 AND slsr.cgpa < 8.0)::int AS "gradeA",
        COUNT(DISTINCT slsr.student_id) FILTER (WHERE slsr.cgpa >= 6.0 AND slsr.cgpa < 7.0)::int AS "gradeBPlus",
        COUNT(DISTINCT slsr.student_id) FILTER (WHERE slsr.cgpa >= 5.5 AND slsr.cgpa < 6.0)::int AS "gradeB",
        COUNT(DISTINCT slsr.student_id) FILTER (WHERE slsr.cgpa < 5.5 OR slsr.overall_result = 'FAIL')::int AS "gradeF"
      FROM student_years sy
      LEFT JOIN student_latest_sem_result slsr ON sy.student_id = slsr.student_id AND slsr.rank = 1
      LEFT JOIN student_backlogs sb ON sy.student_id = sb.student_id
      GROUP BY sy.classification, sy.year_number
      ORDER BY sy.year_number ASC NULLS LAST
    `;

    const res = await query(sql, params);
    const romanLabels: Record<number, string> = {
      1: 'I Year (I & II Sem)',
      2: 'II Year (III & IV Sem)',
      3: 'III Year (V & VI Sem)',
      4: 'IV Year (VII & VIII Sem)',
      5: 'V Year (IX & X Sem)',
    };

    const emptyBucket = (year: number, yearName: string) => ({
      year,
      yearName,
      totalStudents: 0,
      studentsWithResults: 0,
      passedStudents: 0,
      failedStudents: 0,
      passPercentage: null as number | null,
      averageSGPA: null as number | null,
      averageCGPA: null as number | null,
      mismatchStudents: 0,
      backlogDistribution: {
        zeroBacklogs: 0,
        oneBacklog: 0,
        twoBacklogs: 0,
        threeOrMoreBacklogs: 0,
        totalBacklogStudents: 0,
      },
      gradeDistribution: {
        'O (9.0 - 10.0)': 0,
        'A+ (8.0 - 8.99)': 0,
        'A (7.0 - 7.99)': 0,
        'B+ (6.0 - 6.99)': 0,
        'B (5.5 - 5.99)': 0,
        'F / Arrears (< 5.5)': 0,
      },
    });

    const yearMap: Record<number, ReturnType<typeof emptyBucket>> = {};
    for (let y = 1; y <= 4; y++) {
      yearMap[y] = emptyBucket(y, romanLabels[y]);
    }

    let graduatedCount = 0;
    let unclassifiedCount = 0;
    let mismatchCount = 0;

    for (const r of res.rows as any[]) {
      mismatchCount += Number(r.mismatchStudents || 0);
      if (r.classification === 'GRADUATED') {
        graduatedCount += Number(r.totalStudents || 0);
        continue;
      }
      if (r.classification === 'UNCLASSIFIED' || r.yearNumber === null) {
        unclassifiedCount += Number(r.totalStudents || 0);
        continue;
      }

      const y = Number(r.yearNumber);
      const studentsWithResults = Number(r.studentsWithResults || 0);
      const passedStudents = Number(r.passedStudents || 0);
      const oneB = Number(r.oneBacklog || 0);
      const twoB = Number(r.twoBacklogs || 0);
      const threeB = Number(r.threeOrMoreBacklogs || 0);

      yearMap[y] = {
        year: y,
        yearName: romanLabels[y] || `Year ${y}`,
        totalStudents: Number(r.totalStudents || 0),
        studentsWithResults,
        passedStudents,
        failedStudents: Number(r.failedStudents || 0),
        passPercentage:
          studentsWithResults > 0
            ? Math.round(((passedStudents * 100.0) / studentsWithResults) * 100) / 100
            : null,
        averageSGPA: r.averageSGPA != null ? Number(r.averageSGPA) : null,
        averageCGPA: r.averageCGPA != null ? Number(r.averageCGPA) : null,
        mismatchStudents: Number(r.mismatchStudents || 0),
        backlogDistribution: {
          zeroBacklogs: Number(r.zeroBacklogs || 0),
          oneBacklog: oneB,
          twoBacklogs: twoB,
          threeOrMoreBacklogs: threeB,
          totalBacklogStudents: oneB + twoB + threeB,
        },
        gradeDistribution: {
          'O (9.0 - 10.0)': Number(r.gradeO || 0),
          'A+ (8.0 - 8.99)': Number(r.gradeAPlus || 0),
          'A (7.0 - 7.99)': Number(r.gradeA || 0),
          'B+ (6.0 - 6.99)': Number(r.gradeBPlus || 0),
          'B (5.5 - 5.99)': Number(r.gradeB || 0),
          'F / Arrears (< 5.5)': Number(r.gradeF || 0),
        },
      };
    }

    const years = Object.values(yearMap).sort((a, b) => a.year - b.year);
    return {
      session,
      years,
      graduatedCount,
      unclassifiedCount,
      mismatchCount,
    };
  },

  /**
   * Session-aware, paginated Drill-down returning exact students for a clicked year,
   * backlog bar, grade bar, unclassified, graduated, or mismatch bucket.
   */
  async getStudentsDrilldown(params: {
    year?: number | string;
    metric: 'backlog' | 'grade' | 'year' | 'unclassified' | 'graduated' | 'mismatch';
    value?: string;
    search?: string;
    departmentId?: number;
    academicSessionId?: number;
    page?: number;
    limit?: number;
    exportAll?: boolean;
  }): Promise<any> {
    const session = await this.resolveAcademicSession(params.academicSessionId);
    const yearNum = params.year && params.year !== 'all' ? parseInt(String(params.year), 10) : null;
    const { metric, value = '', search } = params;
    const page = Math.max(1, Number(params.page || 1));
    const limit = params.exportAll
      ? 50000
      : Math.min(200, Math.max(1, Number(params.limit || 50)));
    const offset = params.exportAll ? 0 : (page - 1) * limit;

    const queryParams: any[] = [session.startYear];
    const outerWhere: string[] = ['1=1'];

    if (params.departmentId) {
      queryParams.push(params.departmentId);
      outerWhere.push(`sy.department_id = $${queryParams.length}::bigint`);
    }

    if (metric === 'unclassified') {
      outerWhere.push(`sy.classification = 'UNCLASSIFIED'`);
    } else if (metric === 'graduated') {
      outerWhere.push(`sy.classification = 'GRADUATED'`);
    } else if (metric === 'mismatch') {
      outerWhere.push(`sy.has_mismatch = TRUE`);
    } else if (yearNum && !isNaN(yearNum)) {
      queryParams.push(yearNum);
      outerWhere.push(`sy.classification = 'ACTIVE_YEAR' AND sy.year_number = $${queryParams.length}::int`);
    }

    if (search && search.trim()) {
      queryParams.push(`%${search.trim()}%`);
      outerWhere.push(
        `(sy.hall_ticket_number ILIKE $${queryParams.length}
          OR sy.full_name ILIKE $${queryParams.length}
          OR COALESCE(sy.college_email, '') ILIKE $${queryParams.length}
          OR COALESCE(sy.email, '') ILIKE $${queryParams.length}
          OR COALESCE(sy.phone_number, '') ILIKE $${queryParams.length})`
      );
    }

    if (metric === 'backlog') {
      const v = String(value).trim().toLowerCase();
      if (v === '0' || v.includes('0 backlog')) {
        outerWhere.push(`slsr.student_id IS NOT NULL AND COALESCE(sb.active_backlogs, 0) = 0`);
      } else if (v === '1' || v.includes('1 backlog')) {
        outerWhere.push(`COALESCE(sb.active_backlogs, 0) = 1`);
      } else if (v === '2' || v.includes('2 backlog')) {
        outerWhere.push(`COALESCE(sb.active_backlogs, 0) = 2`);
      } else if (v === '3+' || v === '3' || v.includes('3')) {
        outerWhere.push(`COALESCE(sb.active_backlogs, 0) >= 3`);
      }
    } else if (metric === 'grade') {
      const v = String(value).toUpperCase();
      if (v.startsWith('O') || v.includes('9')) {
        outerWhere.push(`slsr.cgpa >= 9.0 AND slsr.cgpa <= 10.0`);
      } else if (v.startsWith('A+') || v.includes('8')) {
        outerWhere.push(`slsr.cgpa >= 8.0 AND slsr.cgpa < 9.0`);
      } else if (v.startsWith('A') || v.includes('7')) {
        outerWhere.push(`slsr.cgpa >= 7.0 AND slsr.cgpa < 8.0`);
      } else if (v.startsWith('B+') || v.includes('6')) {
        outerWhere.push(`slsr.cgpa >= 6.0 AND slsr.cgpa < 7.0`);
      } else if (v.startsWith('B') || v.includes('5.5')) {
        outerWhere.push(`slsr.cgpa >= 5.5 AND slsr.cgpa < 6.0`);
      } else if (v.startsWith('F') || v.includes('FAIL') || v.includes('ARREAR')) {
        outerWhere.push(`slsr.cgpa < 5.5 OR slsr.overall_result = 'FAIL'`);
      }
    }

    const baseCte = `
      WITH student_base AS (
        SELECT
          s.id AS student_id,
          s.hall_ticket_number,
          s.full_name,
          s.email,
          NULLIF(COALESCE(
            NULLIF(TRIM(s.extra_data->>'College Email'), ''),
            NULLIF(TRIM(s.extra_data->>'Official Email'), ''),
            NULLIF(TRIM(s.extra_data->>'college_email'), '')
          ), '') AS college_email,
          COALESCE(NULLIF(TRIM(s.phone_number), ''), NULLIF(TRIM(s.mobile), '')) AS phone_number,
          s.admission_year AS stored_admission_year,
          ab.start_year AS batch_start_year,
          ab.batch_name,
          COALESCE(p.duration_years, 4) AS program_duration,
          p.department_id,
          p.program_code,
          p.program_name,
          d.department_code,
          d.department_name,
          sem_curr.semester_name AS current_semester_name,
          UPPER(COALESCE(sae.enrollment_status, s.academic_status, 'ACTIVE')) AS effective_status,
          (LOWER(COALESCE(s.admission_type, '')) ~ '(lateral|\\ble\\b|ecet)') AS is_lateral,
          CASE
            WHEN s.hall_ticket_number ~ '^[0-9]{2}[A-Za-z]'
              AND (2000 + CAST(LEFT(s.hall_ticket_number, 2) AS integer)) BETWEEN 1990 AND ($1::int + 1)
            THEN 2000 + CAST(LEFT(s.hall_ticket_number, 2) AS integer)
            ELSE NULL
          END AS ht_admission_year,
          CASE
            WHEN s.admission_year IS NOT NULL AND s.admission_year BETWEEN 1990 AND ($1::int + 1) THEN s.admission_year
            WHEN ab.start_year IS NOT NULL AND ab.start_year BETWEEN 1990 AND ($1::int + 1) THEN ab.start_year
            WHEN s.hall_ticket_number ~ '^[0-9]{2}[A-Za-z]'
              AND (2000 + CAST(LEFT(s.hall_ticket_number, 2) AS integer)) BETWEEN 1990 AND ($1::int + 1)
            THEN 2000 + CAST(LEFT(s.hall_ticket_number, 2) AS integer)
            ELSE NULL
          END AS effective_admission_year
        FROM students s
        LEFT JOIN semesters sem_curr ON s.current_semester_id = sem_curr.id
        LEFT JOIN student_academic_enrollments sae ON s.id = sae.student_id
        LEFT JOIN academic_batches ab ON sae.academic_batch_id = ab.id
        LEFT JOIN programs p ON ab.program_id = p.id
        LEFT JOIN departments d ON p.department_id = d.id
      ),
      student_years AS (
        SELECT
          *,
          (
            ht_admission_year IS NOT NULL
            AND (
              (stored_admission_year IS NOT NULL AND stored_admission_year <> ht_admission_year)
              OR (batch_start_year IS NOT NULL AND batch_start_year <> ht_admission_year)
            )
          ) AS has_mismatch,
          CASE
            WHEN effective_admission_year IS NULL THEN 'UNCLASSIFIED'
            WHEN effective_status = 'GRADUATED' THEN 'GRADUATED'
            WHEN (($1::int - effective_admission_year + 1) + CASE WHEN is_lateral THEN 1 ELSE 0 END) > program_duration THEN 'GRADUATED'
            WHEN (($1::int - effective_admission_year + 1) + CASE WHEN is_lateral THEN 1 ELSE 0 END) < 1 THEN 'UNCLASSIFIED'
            ELSE 'ACTIVE_YEAR'
          END AS classification,
          CASE
            WHEN effective_admission_year IS NULL THEN NULL
            WHEN effective_status = 'GRADUATED' THEN 0
            WHEN (($1::int - effective_admission_year + 1) + CASE WHEN is_lateral THEN 1 ELSE 0 END) > program_duration THEN 0
            WHEN (($1::int - effective_admission_year + 1) + CASE WHEN is_lateral THEN 1 ELSE 0 END) < 1 THEN NULL
            ELSE (($1::int - effective_admission_year + 1) + CASE WHEN is_lateral THEN 1 ELSE 0 END)
          END AS year_number
        FROM student_base
      ),
      latest_subject_attempts AS (
        SELECT
          er.student_id,
          er.subject_id,
          er.grade,
          er.result_status,
          sub.subject_code,
          sub.subject_name,
          ROW_NUMBER() OVER (
            PARTITION BY er.student_id, er.subject_id
            ORDER BY COALESCE(e.exam_date, e.created_at::date) DESC, er.attempt_number DESC, er.id DESC
          ) AS rank
        FROM exam_results er
        JOIN examinations e ON er.examination_id = e.id
        JOIN subjects sub ON er.subject_id = sub.id
      ),
      student_backlogs AS (
        SELECT
          student_id,
          COUNT(*) FILTER (WHERE result_status IN ('FAIL', 'ABSENT', 'WITHHELD')) AS active_backlogs,
          json_agg(
            json_build_object(
              'subjectCode', subject_code,
              'subjectName', subject_name,
              'grade', grade,
              'status', result_status
            )
          ) FILTER (WHERE result_status IN ('FAIL', 'ABSENT', 'WITHHELD')) AS failed_subjects
        FROM latest_subject_attempts
        WHERE rank = 1
        GROUP BY student_id
      ),
      student_latest_sem_result AS (
        SELECT
          ssr.student_id,
          ssr.sgpa,
          ssr.cgpa,
          ssr.overall_result,
          ROW_NUMBER() OVER (
            PARTITION BY ssr.student_id
            ORDER BY ssr.created_at DESC, ssr.id DESC
          ) AS rank
        FROM student_semester_results ssr
      )
    `;

    const countRes = await query<{ total: string }>(
      `${baseCte}
       SELECT COUNT(*)::text AS total
       FROM student_years sy
       LEFT JOIN student_backlogs sb ON sy.student_id = sb.student_id
       LEFT JOIN student_latest_sem_result slsr ON sy.student_id = slsr.student_id AND slsr.rank = 1
       WHERE ${outerWhere.join(' AND ')}`,
      queryParams
    );
    const totalCount = parseInt(countRes.rows[0]?.total || '0', 10);

    const dataParams = [...queryParams, limit, offset];
    const limitIdx = queryParams.length + 1;
    const offsetIdx = queryParams.length + 2;

    const dataRes = await query(
      `${baseCte}
       SELECT
         sy.student_id::text AS id,
         sy.hall_ticket_number AS "hallTicketNumber",
         sy.full_name AS "fullName",
         sy.email,
         sy.college_email AS "collegeEmail",
         sy.phone_number AS "phoneNumber",
         sy.effective_admission_year AS "admissionYear",
         sy.ht_admission_year AS "htAdmissionYear",
         sy.has_mismatch AS "hasMismatch",
         sy.classification,
         sy.year_number AS "yearNumber",
         sy.batch_name AS "batchName",
         sy.program_code AS "programCode",
         sy.program_name AS "programName",
         sy.current_semester_name AS "currentSemester",
         sy.department_code AS "departmentCode",
         sy.department_name AS "departmentName",
         COALESCE(sb.active_backlogs, 0)::int AS "backlogCount",
         COALESCE(sb.failed_subjects, '[]'::json) AS "failedSubjects",
         slsr.sgpa::float AS sgpa,
         slsr.cgpa::float AS cgpa,
         COALESCE(slsr.overall_result, 'PENDING') AS "overallResult"
       FROM student_years sy
       LEFT JOIN student_backlogs sb ON sy.student_id = sb.student_id
       LEFT JOIN student_latest_sem_result slsr ON sy.student_id = slsr.student_id AND slsr.rank = 1
       WHERE ${outerWhere.join(' AND ')}
       ORDER BY sy.hall_ticket_number ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      dataParams
    );

    const romanYears: Record<number, string> = {
      1: 'I Year',
      2: 'II Year',
      3: 'III Year',
      4: 'IV Year',
      5: 'V Year',
    };

    const students = dataRes.rows.map((row: any) => ({
      ...row,
      yearName:
        row.classification === 'GRADUATED'
          ? 'Graduated / Completed'
          : row.classification === 'UNCLASSIFIED'
            ? 'Unclassified'
            : romanYears[Number(row.yearNumber)] || `Year ${row.yearNumber}`,
      backlogCount: Number(row.backlogCount || 0),
      sgpa: row.sgpa != null ? Number(row.sgpa) : null,
      cgpa: row.cgpa != null ? Number(row.cgpa) : null,
    }));

    return {
      session,
      filter: { year: yearNum ?? 'all', metric, value },
      totalCount,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: totalCount > 0 ? Math.ceil(totalCount / limit) : 0,
      },
      students,
    };
  },
};
