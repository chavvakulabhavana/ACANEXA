import { query } from '../config/database';
import { ISubject } from '../interfaces/db.interface';
import {
  normalizeAcademicYear,
  normalizeSemesterValue,
} from '../utils/subjectNormalizer';

export interface SubjectQueryParams {
  semester?: string;
  academicYear?: string;
  search?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

const SUBJECT_SELECT_BASE = `
  SELECT
    s.id::int AS id,
    COALESCE(NULLIF(TRIM(s.subject_code), ''), NULLIF(TRIM(s.subjectcode), ''), '') AS "subjectCode",
    COALESCE(NULLIF(TRIM(s.subject_name), ''), NULLIF(TRIM(s.subjectname), ''), '') AS "subjectName",
    COALESCE(NULLIF(TRIM(s.department), ''), 'CSE') AS department,
    COALESCE(
      NULLIF(TRIM(s.semester), ''),
      (
        SELECT CASE sem.semester_number
          WHEN 1 THEN '1-1'
          WHEN 2 THEN '1-2'
          WHEN 3 THEN '2-1'
          WHEN 4 THEN '2-2'
          WHEN 5 THEN '3-1'
          WHEN 6 THEN '3-2'
          WHEN 7 THEN '4-1'
          WHEN 8 THEN '4-2'
          ELSE sem.semester_name
        END
        FROM exam_results er
        JOIN examinations e ON e.id = er.examination_id
        JOIN semesters sem ON sem.id = e.semester_id
        WHERE er.subject_id = s.id
        ORDER BY e.id DESC
        LIMIT 1
      ),
      (
        SELECT CASE sem.semester_number
          WHEN 1 THEN '1-1'
          WHEN 2 THEN '1-2'
          WHEN 3 THEN '2-1'
          WHEN 4 THEN '2-2'
          WHEN 5 THEN '3-1'
          WHEN 6 THEN '3-2'
          WHEN 7 THEN '4-1'
          WHEN 8 THEN '4-2'
          ELSE sem.semester_name
        END
        FROM curriculum_subjects cs
        JOIN semesters sem ON sem.id = cs.semester_id
        WHERE cs.subject_id = s.id
        ORDER BY cs.id DESC
        LIMIT 1
      ),
      ''
    ) AS semester,
    COALESCE(
      NULLIF(TRIM(s.academic_year), ''),
      (
        SELECT CASE
          WHEN sess.session_name ~ '^\\d{4}-\\d{4}$'
            THEN LEFT(sess.session_name, 4) || '-' || RIGHT(sess.session_name, 2)
          ELSE TRIM(sess.session_name)
        END
        FROM exam_results er
        JOIN examinations e ON e.id = er.examination_id
        JOIN academic_sessions sess ON sess.id = e.academic_session_id
        WHERE er.subject_id = s.id
        ORDER BY e.id DESC
        LIMIT 1
      ),
      ''
    ) AS "academicYear",
    COALESCE(s.credits, 0)::float AS credits,
    COALESCE(s.isactive, 1) AS "isActive",
    s.created_at::text AS "createdAt",
    s.updated_at::text AS "updatedAt"
  FROM subjects s
`;

const SORT_COLUMN_MAP: Record<string, string> = {
  subjectCode: '"subjectCode"',
  subjectName: '"subjectName"',
  credits: 'credits',
  semester: 'semester',
  academicYear: '"academicYear"',
  department: 'department',
};

const normalizeRow = (row: ISubject): ISubject => ({
  ...row,
  subjectCode: (row.subjectCode || '').trim(),
  subjectName: (row.subjectName || '').trim(),
  department: (row.department || 'CSE').trim(),
  semester: normalizeSemesterValue(row.semester),
  academicYear: normalizeAcademicYear(row.academicYear),
  credits: row.credits ?? 0,
  isActive: row.isActive ?? 1,
});

export const subjectRepository = {
  create: async (sub: Omit<ISubject, 'id'>): Promise<number> => {
    const code = sub.subjectCode.toUpperCase().trim();
    const name = sub.subjectName.trim();
    const department = (sub.department || 'CSE').trim();
    const semester = normalizeSemesterValue(sub.semester);
    const academicYear = normalizeAcademicYear(sub.academicYear);
    const credits =
      sub.credits !== undefined && sub.credits !== null && !Number.isNaN(Number(sub.credits))
        ? Number(sub.credits)
        : 4;
    const isActive = sub.isActive ?? 1;

    const res = await query<{ id: number }>(
      `INSERT INTO subjects (
        subject_code, subject_name, department, semester, academic_year, credits, isactive, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING id::int AS id`,
      [code, name, department, semester, academicYear, credits, isActive]
    );
    return res.rows[0].id;
  },

  findById: async (id: number): Promise<ISubject | undefined> => {
    const res = await query<ISubject>(
      `SELECT * FROM (${SUBJECT_SELECT_BASE}) sub
       WHERE sub.id = $1::bigint AND sub."isActive" = 1`,
      [id]
    );
    return res.rows[0] ? normalizeRow(res.rows[0]) : undefined;
  },

  findByCode: async (subjectCode: string): Promise<ISubject | undefined> => {
    const normalized = subjectCode.toUpperCase().trim();
    const res = await query<ISubject>(
      `SELECT * FROM (${SUBJECT_SELECT_BASE}) sub
       WHERE UPPER(sub."subjectCode") = $1 AND sub."isActive" = 1
       LIMIT 1`,
      [normalized]
    );
    return res.rows[0] ? normalizeRow(res.rows[0]) : undefined;
  },

  findByCodeIncludingInactive: async (subjectCode: string): Promise<ISubject | undefined> => {
    const normalized = subjectCode.toUpperCase().trim();
    const res = await query<ISubject>(
      `SELECT * FROM (${SUBJECT_SELECT_BASE}) sub
       WHERE UPPER(sub."subjectCode") = $1
       LIMIT 1`,
      [normalized]
    );
    return res.rows[0] ? normalizeRow(res.rows[0]) : undefined;
  },

  findAll: async (params?: SubjectQueryParams): Promise<ISubject[]> => {
    const conditions: string[] = ['sub."isActive" = 1'];
    const queryParams: any[] = [];
    let idx = 1;

    if (params?.semester && params.semester.trim() !== '') {
      const semNorm = normalizeSemesterValue(params.semester);
      queryParams.push(semNorm);
      conditions.push(`LOWER(TRIM(sub.semester)) = LOWER(TRIM($${idx}))`);
      idx++;
    }

    if (params?.academicYear && params.academicYear.trim() !== '') {
      const ayNorm = normalizeAcademicYear(params.academicYear);
      queryParams.push(ayNorm);
      conditions.push(`LOWER(TRIM(sub."academicYear")) = LOWER(TRIM($${idx}))`);
      idx++;
    }

    if (params?.search && params.search.trim() !== '') {
      queryParams.push(`%${params.search.trim()}%`);
      conditions.push(
        `(sub."subjectCode" ILIKE $${idx} OR sub."subjectName" ILIKE $${idx})`
      );
      idx++;
    }

    const sortCol =
      params?.sortBy && SORT_COLUMN_MAP[params.sortBy]
        ? SORT_COLUMN_MAP[params.sortBy]
        : null;
    const sortDir = params?.sortDir === 'desc' ? 'DESC' : 'ASC';
    const orderBy = sortCol
      ? `${sortCol} ${sortDir}, sub."subjectCode" ASC`
      : 'sub.semester ASC, sub."subjectCode" ASC';

    const sql = `
      SELECT * FROM (${SUBJECT_SELECT_BASE}) sub
      WHERE ${conditions.join(' AND ')}
      ORDER BY ${orderBy}
    `;

    const res = await query<ISubject>(sql, queryParams);
    return res.rows.map(normalizeRow);
  },

  getFilterOptions: async (): Promise<{
    semesters: string[];
    academicYears: string[];
  }> => {
    const [subRes, sessRes] = await Promise.all([
      query<{ semester: string; academicYear: string }>(
        `SELECT DISTINCT sub.semester, sub."academicYear"
         FROM (${SUBJECT_SELECT_BASE}) sub
         WHERE sub."isActive" = 1`
      ),
      query<{ sessionName: string }>(
        'SELECT session_name AS "sessionName" FROM academic_sessions ORDER BY session_name ASC'
      ),
    ]);

    const semSet = new Set<string>(['1-1', '1-2', '2-1', '2-2', '3-1', '3-2', '4-1', '4-2']);
    const yearSet = new Set<string>();

    for (const r of sessRes.rows) {
      const y = normalizeAcademicYear(r.sessionName);
      if (y) yearSet.add(y);
    }
    for (const r of subRes.rows) {
      const s = normalizeSemesterValue(r.semester);
      if (s) semSet.add(s);
      const y = normalizeAcademicYear(r.academicYear);
      if (y) yearSet.add(y);
    }

    return {
      semesters: Array.from(semSet).sort((a, b) => a.localeCompare(b)),
      academicYears: Array.from(yearSet).sort((a, b) => b.localeCompare(a)),
    };
  },

  update: async (id: number, sub: Partial<ISubject>): Promise<void> => {
    const sets: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (sub.subjectCode !== undefined) {
      const code = sub.subjectCode.toUpperCase().trim();
      params.push(code);
      sets.push(`subject_code = $${idx}`);
      idx++;
    }

    if (sub.subjectName !== undefined) {
      const name = sub.subjectName.trim();
      params.push(name);
      sets.push(`subject_name = $${idx}`);
      idx++;
    }

    if (sub.department !== undefined) {
      params.push((sub.department || 'CSE').trim());
      sets.push(`department = $${idx}`);
      idx++;
    }

    if (sub.semester !== undefined) {
      params.push(normalizeSemesterValue(sub.semester));
      sets.push(`semester = $${idx}`);
      idx++;
    }

    if (sub.academicYear !== undefined) {
      params.push(normalizeAcademicYear(sub.academicYear));
      sets.push(`academic_year = $${idx}`);
      idx++;
    }

    if (sub.credits !== undefined && sub.credits !== null && !Number.isNaN(Number(sub.credits))) {
      params.push(Number(sub.credits));
      sets.push(`credits = $${idx}`);
      idx++;
    }

    if (sub.isActive !== undefined) {
      params.push(Number(sub.isActive));
      sets.push(`isactive = $${idx}`);
      idx++;
    }

    if (sets.length === 0) return;

    sets.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);

    await query(
      `UPDATE subjects SET ${sets.join(', ')} WHERE id = $${idx}::bigint`,
      params
    );
  },

  softDelete: async (id: number): Promise<void> => {
    await query(
      'UPDATE subjects SET isactive = 0, updated_at = CURRENT_TIMESTAMP WHERE id = $1::bigint',
      [id]
    );
  },
};
