import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import * as xlsx from 'xlsx';
import { getClient, query } from '../../config/database';
import { accountProvisioningService } from '../accountProvisioning.service';
import { ApiError } from '../../utils/ApiError';
import { logger } from '../../utils/logger';
import {
  normalizeAcademicYear,
  normalizeSemesterValue,
  semesterNumberToLabel,
} from '../../utils/subjectNormalizer';
import {
  IMPORT_SCHEMAS,
  UniversalImportType,
  getPublicSchemas,
} from './importSchemaRegistry';
import {
  WorkbookInspectionResult,
  buildSheetInspection,
  inspectWorkbookBuffer,
  normalizeAadhaar,
  normalizeGender,
  normalizePercentage,
  normalizePhone,
  parseFlexibleDate,
} from './universalExcelInspector';

export interface ColumnMappingEntry {
  columnIndex: number;
  header: string;
  targetField: string; // field key, "__EXTRA__" (store in extra_data), or "__IGNORE__"
}

export interface RowValidationError {
  rowNumber: number;
  identifier: string;
  reason: string;
  errors: string[];
}

export interface UniversalPreviewRequest {
  token: string;
  sheetName: string;
  headerRowIndex: number;
  importType: UniversalImportType;
  mapping: ColumnMappingEntry[];
}

export interface UniversalPreviewResult {
  token: string;
  fileName: string;
  sheetName: string;
  headerRowIndex: number;
  importType: UniversalImportType;
  summary: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    duplicateRows: number;
    toInsert: number;
    toUpdate: number;
    missingFieldCounts: Record<string, number>;
  };
  missingRequiredFields: string[];
  previewRows: Array<{
    rowNumber: number;
    status: 'NEW' | 'UPDATE' | 'INVALID' | 'DUPLICATE';
    values: Record<string, string | number | null>;
    extra: Record<string, string>;
    errors: string[];
  }>;
  validationErrors: RowValidationError[];
}

export interface UniversalImportContext {
  token: string;
  sheetName: string;
  headerRowIndex: number;
  importType: UniversalImportType;
  mapping: ColumnMappingEntry[];
  batchId?: number;
  sectionId?: number;
  examinationId?: number;
  semesterId?: number;
  uploadedByUserId?: number;
  uploadedByName?: string;
}

interface StagedWorkbook {
  token: string;
  fileName: string;
  fileHash: string;
  workbook: xlsx.WorkBook;
  inspection: WorkbookInspectionResult;
  createdAt: number;
  expiresAt: number;
}

class UniversalWorkbookStaging {
  private store = new Map<string, StagedWorkbook>();
  private readonly TTL_MS = 30 * 60 * 1000;

  constructor() {
    const timer = setInterval(() => this.cleanup(), 5 * 60 * 1000);
    if (typeof timer.unref === 'function') timer.unref();
  }

  public put(fileName: string, fileHash: string, workbook: xlsx.WorkBook, inspection: WorkbookInspectionResult): string {
    const token = crypto.randomBytes(24).toString('hex');
    const now = Date.now();
    this.store.set(token, {
      token,
      fileName,
      fileHash,
      workbook,
      inspection,
      createdAt: now,
      expiresAt: now + this.TTL_MS,
    });
    return token;
  }

  public get(token: string): StagedWorkbook | null {
    const item = this.store.get(token);
    if (!item) return null;
    if (Date.now() > item.expiresAt) {
      this.store.delete(token);
      return null;
    }
    return item;
  }

  public remove(token: string): void {
    this.store.delete(token);
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [k, v] of this.store.entries()) {
      if (now > v.expiresAt) this.store.delete(k);
    }
  }
}

const workbookStaging = new UniversalWorkbookStaging();

const csvEscape = (value: unknown): string => {
  let str = String(value ?? '');
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

interface ParsedDynamicRow {
  rowNumber: number;
  identifier: string;
  values: Record<string, any>;
  extra: Record<string, string>;
  errors: string[];
  isDuplicate: boolean;
}

function normalizeStatus(raw: unknown): string | null {
  const s = String(raw ?? '').trim().toUpperCase();
  if (!s) return null;
  if (['ACTIVE', 'ENROLLED', 'CURRENT', 'PURSUING', 'REGULAR'].includes(s)) return 'ACTIVE';
  if (['INACTIVE', 'DROPPED', 'LEFT', 'WITHDRAWN', 'DISCONTINUED'].includes(s)) return 'INACTIVE';
  if (['GRADUATED', 'PASSED OUT', 'COMPLETED', 'ALUMNI'].includes(s)) return 'GRADUATED';
  if (['SUSPENDED', 'DETAINED', 'HOLD'].includes(s)) return 'SUSPENDED';
  return s;
}

function normalizeAttendanceStatus(raw: unknown): 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED' | null {
  const s = String(raw ?? '').trim().toUpperCase();
  if (!s) return null;
  if (['P', 'PRESENT', '1', 'YES', 'Y'].includes(s)) return 'PRESENT';
  if (['A', 'ABSENT', '0', 'NO', 'N', 'AB'].includes(s)) return 'ABSENT';
  if (['L', 'LATE'].includes(s)) return 'LATE';
  if (['E', 'EXCUSED', 'OD', 'ML'].includes(s)) return 'EXCUSED';
  return null;
}

function parseAndValidateRows(
  sheet: xlsx.WorkSheet,
  headerRowIndex: number,
  importType: UniversalImportType,
  mapping: ColumnMappingEntry[]
): {
  parsedRows: ParsedDynamicRow[];
  missingRequiredFields: string[];
  missingFieldCounts: Record<string, number>;
} {
  const schema = IMPORT_SCHEMAS[importType];
  if (!schema) {
    throw ApiError.badRequest(`Unsupported import type: ${importType}`);
  }

  const mappedTargets = new Set(mapping.map((m) => m.targetField));
  const missingRequiredFields = schema.fields
    .filter((f) => f.required && !mappedTargets.has(f.key))
    .map((f) => f.label);

  const rawRows: unknown[][] = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  const dataRows = rawRows.slice(headerRowIndex + 1);
  const fieldDefMap = new Map(schema.fields.map((f) => [f.key, f]));
  const uniqueKeys = schema.fields.filter((f) => f.uniqueKey).map((f) => f.key);
  const seenIdentifiers = new Set<string>();
  const missingFieldCounts: Record<string, number> = {};
  const parsedRows: ParsedDynamicRow[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i];
    if (!Array.isArray(row) || row.every((c) => String(c ?? '').trim() === '')) continue;

    const rowNumber = headerRowIndex + 2 + i;
    const values: Record<string, any> = {};
    const extra: Record<string, string> = {};
    const errors: string[] = [];

    for (const m of mapping) {
      if (m.targetField === '__IGNORE__') continue;
      const rawCell = row[m.columnIndex];
      const strVal = rawCell === null || rawCell === undefined ? '' : String(rawCell).trim();

      if (m.targetField === '__EXTRA__') {
        if (strVal !== '' && m.header) {
          extra[m.header] = strVal;
        }
        continue;
      }

      const def = fieldDefMap.get(m.targetField);
      if (!def) continue;

      if (strVal === '') {
        missingFieldCounts[def.label] = (missingFieldCounts[def.label] || 0) + 1;
        values[def.key] = null;
        continue;
      }

      switch (def.type) {
        case 'email': {
          const email = strVal.toLowerCase();
          if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            values[def.key] = email;
          } else {
            errors.push(`Invalid email in "${m.header}": ${strVal}`);
          }
          break;
        }
        case 'phone': {
          const p = normalizePhone(rawCell);
          if (p.valid) values[def.key] = p.value;
          else errors.push(`Invalid phone number in "${m.header}": ${strVal}`);
          break;
        }
        case 'date': {
          const d = parseFlexibleDate(rawCell);
          if (d) values[def.key] = d;
          else errors.push(`Invalid date in "${m.header}": ${strVal}`);
          break;
        }
        case 'gender': {
          values[def.key] = normalizeGender(rawCell);
          break;
        }
        case 'aadhaar': {
          const a = normalizeAadhaar(rawCell);
          if (a.valid) values[def.key] = a.value;
          else errors.push(`Invalid Aadhaar number in "${m.header}" (must be 12 digits)`);
          break;
        }
        case 'percentage': {
          const pct = normalizePercentage(rawCell);
          if (pct.valid) values[def.key] = pct.value;
          else errors.push(`Invalid percentage in "${m.header}": ${strVal} (must be 0-100)`);
          break;
        }
        case 'integer': {
          const n = Number(strVal.replace(/\.0+$/, ''));
          if (Number.isInteger(n)) values[def.key] = n;
          else errors.push(`Invalid integer in "${m.header}": ${strVal}`);
          break;
        }
        case 'number': {
          const n = Number(strVal);
          if (!isNaN(n)) values[def.key] = n;
          else errors.push(`Invalid number in "${m.header}": ${strVal}`);
          break;
        }
        case 'status': {
          values[def.key] = normalizeStatus(rawCell);
          break;
        }
        default: {
          values[def.key] = strVal;
          break;
        }
      }
    }

    // Standardize casing for key identifiers
    if (values.hallTicketNumber) {
      values.hallTicketNumber = String(values.hallTicketNumber).trim().toUpperCase();
    }
    if (values.subjectCode) {
      values.subjectCode = String(values.subjectCode).trim().toUpperCase();
    }
    if (importType === 'SUBJECTS') {
      if (values.semester) {
        values.semester = normalizeSemesterValue(values.semester);
      }
      if (values.academicYear) {
        values.academicYear = normalizeAcademicYear(values.academicYear);
      }
      if (values.credits !== null && values.credits !== undefined && Number(values.credits) < 0) {
        errors.push(`Credits cannot be negative: ${values.credits}`);
      }
    }
    if (values.facultyId) {
      values.facultyId = String(values.facultyId).trim().toUpperCase();
    }
    if (importType === 'ATTENDANCE' && values.status) {
      const att = normalizeAttendanceStatus(values.status);
      if (!att) {
        errors.push(`Invalid attendance status: "${values.status}" (expected P/A/L/E or Present/Absent/Late/Excused)`);
      } else {
        values.status = att;
      }
    }

    // Validate required fields present on this row
    for (const f of schema.fields) {
      if (f.required && !missingRequiredFields.includes(f.label)) {
        const val = values[f.key];
        if (val === null || val === undefined || String(val).trim() === '') {
          errors.push(`Missing required field: ${f.label}`);
        }
      }
    }

    // Build unique composite identifier
    const identifier = uniqueKeys
      .map((k) => String(values[k] ?? '').trim().toUpperCase())
      .filter(Boolean)
      .join(' | ');

    let isDuplicate = false;
    if (identifier && errors.length === 0) {
      if (seenIdentifiers.has(identifier)) {
        isDuplicate = true;
        errors.push(`Duplicate record "${identifier}" appears multiple times in this sheet`);
      } else {
        seenIdentifiers.add(identifier);
      }
    }

    parsedRows.push({
      rowNumber,
      identifier: identifier || `Row ${rowNumber}`,
      values,
      extra,
      errors,
      isDuplicate,
    });
  }

  return { parsedRows, missingRequiredFields, missingFieldCounts };
}

async function computeExistingSet(
  importType: UniversalImportType,
  parsedRows: ParsedDynamicRow[]
): Promise<Set<string>> {
  const existing = new Set<string>();
  const validRows = parsedRows.filter((r) => r.errors.length === 0);
  if (validRows.length === 0) return existing;

  if (importType === 'STUDENT_MASTER' || importType === 'ENROLLMENT') {
    const hts = Array.from(new Set(validRows.map((r) => String(r.values.hallTicketNumber || '').toUpperCase()).filter(Boolean)));
    if (hts.length > 0) {
      const res = await query<{ ht: string }>(
        'SELECT UPPER(hall_ticket_number) AS ht FROM students WHERE UPPER(hall_ticket_number) = ANY($1)',
        [hts]
      );
      res.rows.forEach((r) => existing.add(r.ht));
    }
  } else if (importType === 'SUBJECTS') {
    const codes = Array.from(new Set(validRows.map((r) => String(r.values.subjectCode || '').toUpperCase()).filter(Boolean)));
    if (codes.length > 0) {
      const res = await query<{ code: string }>(
        `SELECT UPPER(COALESCE(NULLIF(TRIM(subject_code), ''), subjectcode)) AS code
         FROM subjects
         WHERE UPPER(subject_code) = ANY($1) OR UPPER(subjectcode) = ANY($1)`,
        [codes]
      );
      res.rows.forEach((r) => existing.add(r.code));
    }
  } else if (importType === 'FACULTY') {
    const ids = Array.from(new Set(validRows.map((r) => String(r.values.facultyId || '').toUpperCase()).filter(Boolean)));
    if (ids.length > 0) {
      const res = await query<{ fid: string }>(
        'SELECT UPPER(facultyid) AS fid FROM faculty WHERE UPPER(facultyid) = ANY($1)',
        [ids]
      );
      res.rows.forEach((r) => existing.add(r.fid));
    }
  }

  return existing;
}

export const universalImportService = {
  getSchemas: () => getPublicSchemas(),

  inspectUpload: (fileName: string, buffer: Buffer) => {
    const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');
    let parsed;
    try {
      parsed = inspectWorkbookBuffer(fileName, buffer);
    } catch {
      throw ApiError.badRequest('INVALID_SPREADSHEET: Could not read file. Ensure it is a valid .xlsx, .xls, or .csv workbook.');
    }

    if (!parsed.inspection.sheets.length) {
      throw ApiError.badRequest('EMPTY_WORKBOOK: Uploaded workbook contains no readable worksheets.');
    }

    const token = workbookStaging.put(fileName, fileHash, parsed.workbook, parsed.inspection);
    return {
      token,
      fileHash,
      ...parsed.inspection,
      schemas: getPublicSchemas(),
    };
  },

  inspectSheetWithOptions: (
    token: string,
    sheetName: string,
    headerRowIndex?: number,
    importType?: UniversalImportType
  ) => {
    const staged = workbookStaging.get(token);
    if (!staged) {
      throw ApiError.badRequest('IMPORT_TOKEN_EXPIRED: Upload session expired. Please upload the file again.');
    }
    const sheet = staged.workbook.Sheets[sheetName];
    if (!sheet) {
      throw ApiError.badRequest(`Worksheet "${sheetName}" not found in workbook.`);
    }
    return buildSheetInspection(sheetName, sheet, headerRowIndex, importType);
  },

  previewWithMapping: async (req: UniversalPreviewRequest): Promise<UniversalPreviewResult> => {
    const staged = workbookStaging.get(req.token);
    if (!staged) {
      throw ApiError.badRequest('IMPORT_TOKEN_EXPIRED: Upload session expired. Please upload the file again.');
    }
    const sheet = staged.workbook.Sheets[req.sheetName];
    if (!sheet) {
      throw ApiError.badRequest(`Worksheet "${req.sheetName}" not found in workbook.`);
    }

    const { parsedRows, missingRequiredFields, missingFieldCounts } = parseAndValidateRows(
      sheet,
      req.headerRowIndex,
      req.importType,
      req.mapping
    );

    const existingSet = await computeExistingSet(req.importType, parsedRows);

    let validRows = 0;
    let invalidRows = 0;
    let duplicateRows = 0;
    let toInsert = 0;
    let toUpdate = 0;
    const validationErrors: RowValidationError[] = [];

    const previewRows = parsedRows.slice(0, 30).map((row) => {
      let status: 'NEW' | 'UPDATE' | 'INVALID' | 'DUPLICATE' = 'NEW';
      if (row.isDuplicate) status = 'DUPLICATE';
      else if (row.errors.length > 0) status = 'INVALID';
      else if (
        (req.importType === 'STUDENT_MASTER' || req.importType === 'ENROLLMENT') &&
        existingSet.has(String(row.values.hallTicketNumber || '').toUpperCase())
      ) {
        status = 'UPDATE';
      } else if (
        req.importType === 'SUBJECTS' &&
        existingSet.has(String(row.values.subjectCode || '').toUpperCase())
      ) {
        status = 'UPDATE';
      } else if (
        req.importType === 'FACULTY' &&
        existingSet.has(String(row.values.facultyId || '').toUpperCase())
      ) {
        status = 'UPDATE';
      }

      return {
        rowNumber: row.rowNumber,
        status,
        values: row.values,
        extra: row.extra,
        errors: row.errors,
      };
    });

    for (const row of parsedRows) {
      if (row.isDuplicate) {
        duplicateRows++;
        validationErrors.push({
          rowNumber: row.rowNumber,
          identifier: row.identifier,
          reason: row.errors.join('; '),
          errors: row.errors,
        });
      } else if (row.errors.length > 0) {
        invalidRows++;
        validationErrors.push({
          rowNumber: row.rowNumber,
          identifier: row.identifier,
          reason: row.errors.join('; '),
          errors: row.errors,
        });
      } else {
        validRows++;
        const idKey =
          req.importType === 'STUDENT_MASTER' || req.importType === 'ENROLLMENT'
            ? String(row.values.hallTicketNumber || '').toUpperCase()
            : req.importType === 'SUBJECTS'
              ? String(row.values.subjectCode || '').toUpperCase()
              : req.importType === 'FACULTY'
                ? String(row.values.facultyId || '').toUpperCase()
                : '';

        if (idKey && existingSet.has(idKey)) toUpdate++;
        else toInsert++;
      }
    }

    return {
      token: req.token,
      fileName: staged.fileName,
      sheetName: req.sheetName,
      headerRowIndex: req.headerRowIndex,
      importType: req.importType,
      summary: {
        totalRows: parsedRows.length,
        validRows,
        invalidRows,
        duplicateRows,
        toInsert,
        toUpdate,
        missingFieldCounts,
      },
      missingRequiredFields,
      previewRows,
      validationErrors,
    };
  },

  executeImport: async (ctx: UniversalImportContext) => {
    const staged = workbookStaging.get(ctx.token);
    if (!staged) {
      throw ApiError.badRequest('IMPORT_TOKEN_EXPIRED: Upload session expired. Please upload the file again.');
    }
    const sheet = staged.workbook.Sheets[ctx.sheetName];
    if (!sheet) {
      throw ApiError.badRequest(`Worksheet "${ctx.sheetName}" not found in workbook.`);
    }

    const { parsedRows, missingRequiredFields } = parseAndValidateRows(
      sheet,
      ctx.headerRowIndex,
      ctx.importType,
      ctx.mapping
    );

    if (missingRequiredFields.length > 0) {
      throw ApiError.badRequest(
        `Missing required mapped column(s): ${missingRequiredFields.join(', ')}`
      );
    }

    const validRows = parsedRows.filter((r) => r.errors.length === 0);
    const errorReport: RowValidationError[] = parsedRows
      .filter((r) => r.errors.length > 0)
      .map((r) => ({
        rowNumber: r.rowNumber,
        identifier: r.identifier,
        reason: r.errors.join('; '),
        errors: r.errors,
      }));
    const duplicateCount = parsedRows.filter((r) => r.isDuplicate).length;

    const client = await getClient();
    let inserted = 0;
    let updated = 0;
    let skipped = 0;
    const newlyInsertedStudentIds: string[] = [];

    try {
      await client.query('BEGIN');

      if (ctx.importType === 'STUDENT_MASTER') {
        // Optional batch/section context validation
        let validBatchId: number | null = null;
        if (ctx.batchId) {
          const br = await client.query('SELECT id FROM academic_batches WHERE id = $1', [ctx.batchId]);
          if (br.rows.length === 0) throw ApiError.badRequest(`Academic batch ID ${ctx.batchId} not found.`);
          validBatchId = ctx.batchId;
        }
        let validSectionId: number | null = null;
        if (ctx.sectionId) {
          const sr = await client.query('SELECT id FROM sections WHERE id = $1', [ctx.sectionId]);
          if (sr.rows.length === 0) throw ApiError.badRequest(`Section ID ${ctx.sectionId} not found.`);
          validSectionId = ctx.sectionId;
        }

        for (const row of validRows) {
          const v = row.values;
          const ht = String(v.hallTicketNumber).toUpperCase();
          const existingRes = await client.query<{ id: string }>(
            'SELECT id::text AS id FROM students WHERE UPPER(hall_ticket_number) = UPPER($1)',
            [ht]
          );

          let studentId: string;
          if (existingRes.rows.length > 0) {
            studentId = existingRes.rows[0].id;
            // Safe non-destructive merge: NEVER overwrite valid DB data with NULL or empty string
            await client.query(
              `UPDATE students SET
                full_name = COALESCE(NULLIF($1, ''), full_name),
                gender = COALESCE(NULLIF($2, ''), gender),
                date_of_birth = COALESCE($3::date, date_of_birth),
                email = COALESCE(NULLIF($4, ''), email),
                phone_number = COALESCE(NULLIF($5, ''), phone_number),
                father_name = COALESCE(NULLIF($6, ''), father_name),
                mother_name = COALESCE(NULLIF($7, ''), mother_name),
                parent_phone = COALESCE(NULLIF($8, ''), parent_phone),
                address = COALESCE(NULLIF($9, ''), address),
                aadhaar_number = COALESCE(NULLIF($10, ''), aadhaar_number),
                abc_id = COALESCE(NULLIF($11, ''), abc_id),
                branch = COALESCE(NULLIF($12, ''), branch),
                admission_year = COALESCE($13::integer, admission_year),
                admission_number = COALESCE(NULLIF($14, ''), admission_number),
                admission_type = COALESCE(NULLIF($15, ''), admission_type),
                section = COALESCE(NULLIF($16, ''), section),
                year = COALESCE($17::integer, year),
                ssc_percentage = COALESCE($18::numeric, ssc_percentage),
                inter_percentage = COALESCE($19::numeric, inter_percentage),
                previous_percentage = COALESCE($20::numeric, previous_percentage),
                blood_group = COALESCE(NULLIF($21, ''), blood_group),
                category = COALESCE(NULLIF($22, ''), category),
                religion = COALESCE(NULLIF($23, ''), religion),
                caste = COALESCE(NULLIF($24, ''), caste),
                nationality = COALESCE(NULLIF($25, ''), nationality),
                photo_url = COALESCE(NULLIF($26, ''), photo_url),
                academic_status = COALESCE(NULLIF($27, ''), academic_status),
                extra_data = COALESCE(extra_data, '{}'::jsonb) || $28::jsonb,
                updated_at = CURRENT_TIMESTAMP
              WHERE id = $29::bigint`,
              [
                v.fullName || null,
                v.gender || null,
                v.dateOfBirth || null,
                v.email || null,
                v.phoneNumber || null,
                v.fatherName || null,
                v.motherName || null,
                v.parentPhone || null,
                v.address || null,
                v.aadhaarNumber || null,
                v.abcId || null,
                v.branch || null,
                v.admissionYear ?? null,
                v.admissionNumber || null,
                v.admissionType || null,
                v.section || null,
                v.year ?? null,
                v.sscPercentage ?? null,
                v.interPercentage ?? null,
                v.previousPercentage ?? null,
                v.bloodGroup || null,
                v.category || null,
                v.religion || null,
                v.caste || null,
                v.nationality || null,
                v.photoUrl || null,
                v.academicStatus || null,
                JSON.stringify(row.extra || {}),
                studentId,
              ]
            );
            updated++;
          } else {
            const ins = await client.query<{ id: string }>(
              `INSERT INTO students (
                hall_ticket_number, full_name, gender, date_of_birth,
                email, phone_number, father_name, mother_name, parent_phone,
                address, aadhaar_number, abc_id, branch, admission_year, admission_number,
                admission_type, section, year, ssc_percentage, inter_percentage,
                previous_percentage, blood_group, category, religion, caste,
                nationality, photo_url, academic_status, extra_data
              ) VALUES (
                $1, $2, $3, $4::date,
                $5, $6, $7, $8, $9,
                $10, $11, $12, $13, $14::integer, $15,
                $16, $17, $18::integer, $19::numeric, $20::numeric,
                $21::numeric, $22, $23, $24, $25,
                $26, $27, COALESCE(NULLIF($28, ''), 'ACTIVE'), $29::jsonb
              ) RETURNING id::text AS id`,
              [
                ht,
                v.fullName,
                v.gender || null,
                v.dateOfBirth || null,
                v.email || null,
                v.phoneNumber || null,
                v.fatherName || null,
                v.motherName || null,
                v.parentPhone || null,
                v.address || null,
                v.aadhaarNumber || null,
                v.abcId || null,
                v.branch || null,
                v.admissionYear ?? null,
                v.admissionNumber || null,
                v.admissionType || null,
                v.section || null,
                v.year ?? null,
                v.sscPercentage ?? null,
                v.interPercentage ?? null,
                v.previousPercentage ?? null,
                v.bloodGroup || null,
                v.category || null,
                v.religion || null,
                v.caste || null,
                v.nationality || null,
                v.photoUrl || null,
                v.academicStatus || null,
                JSON.stringify(row.extra || {}),
              ]
            );
            studentId = ins.rows[0].id;
            inserted++;
            newlyInsertedStudentIds.push(studentId);
          }

          // Enroll student if batch context was selected and no enrollment exists for that batch
          if (validBatchId) {
            const enr = await client.query(
              'SELECT id FROM student_academic_enrollments WHERE student_id = $1::bigint AND academic_batch_id = $2::bigint',
              [studentId, validBatchId]
            );
            if (enr.rows.length === 0) {
              await client.query(
                `INSERT INTO student_academic_enrollments (
                  student_id, academic_batch_id, section_id, enrollment_status
                ) VALUES ($1::bigint, $2::bigint, $3::bigint, COALESCE(NULLIF($4, ''), 'ACTIVE'))`,
                [studentId, validBatchId, validSectionId, v.academicStatus || null]
              );
            } else if (validSectionId || v.academicStatus) {
              await client.query(
                `UPDATE student_academic_enrollments SET
                  section_id = COALESCE($1::bigint, section_id),
                  enrollment_status = COALESCE(NULLIF($2, ''), enrollment_status)
                 WHERE student_id = $3::bigint AND academic_batch_id = $4::bigint`,
                [validSectionId, v.academicStatus || null, studentId, validBatchId]
              );
            }
          }
        }
      } else if (ctx.importType === 'SUBJECTS') {
        for (const row of validRows) {
          const v = row.values;
          const code = String(v.subjectCode).trim().toUpperCase();
          const name = String(v.subjectName || '').trim();
          const dept = v.department ? String(v.department).trim() : null;
          const semNorm = v.semester ? normalizeSemesterValue(v.semester) : null;
          const ayNorm = v.academicYear ? normalizeAcademicYear(v.academicYear) : null;
          const creditsNum =
            v.credits !== null && v.credits !== undefined && !Number.isNaN(Number(v.credits))
              ? Number(v.credits)
              : null;

          if (creditsNum !== null && creditsNum < 0) {
            skipped++;
            errorReport.push({
              rowNumber: row.rowNumber,
              identifier: code,
              reason: `Invalid negative credits value: ${creditsNum}`,
              errors: ['Credits must be non-negative'],
            });
            continue;
          }

          const ex = await client.query(
            'SELECT id FROM subjects WHERE UPPER(subject_code) = UPPER($1) OR UPPER(subjectcode) = UPPER($1) LIMIT 1',
            [code]
          );
          if (ex.rows.length > 0) {
            await client.query(
              `UPDATE subjects SET
                subject_code = COALESCE(NULLIF(TRIM(subject_code), ''), $1),
                subject_name = COALESCE(NULLIF($2, ''), subject_name),
                department = COALESCE(NULLIF($3, ''), department),
                semester = COALESCE(NULLIF($4, ''), semester),
                academic_year = COALESCE(NULLIF($5, ''), academic_year),
                credits = COALESCE($6::integer, credits),
                isactive = 1,
                updated_at = CURRENT_TIMESTAMP
              WHERE id = $7::bigint`,
              [code, name || null, dept, semNorm, ayNorm, creditsNum !== null ? Math.round(creditsNum) : null, ex.rows[0].id]
            );
            updated++;
          } else {
            await client.query(
              `INSERT INTO subjects (
                subject_code, subject_name, department, semester, academic_year, credits, isactive
              ) VALUES ($1, $2, COALESCE(NULLIF($3, ''), 'CSE'), COALESCE($4, ''), COALESCE($5, ''), COALESCE($6::integer, 4), 1)`,
              [code, name || code, dept, semNorm, ayNorm, creditsNum !== null ? Math.round(creditsNum) : null]
            );
            inserted++;
          }
        }
      } else if (ctx.importType === 'FACULTY') {
        for (const row of validRows) {
          const v = row.values;
          const fid = String(v.facultyId).toUpperCase();
          const ex = await client.query('SELECT id FROM faculty WHERE UPPER(facultyid) = UPPER($1)', [fid]);
          if (ex.rows.length > 0) {
            await client.query(
              `UPDATE faculty SET
                name = COALESCE(NULLIF($1, ''), name),
                email = COALESCE(NULLIF($2, ''), email),
                phone = COALESCE(NULLIF($3, ''), phone),
                designation = COALESCE(NULLIF($4, ''), designation),
                department = COALESCE(NULLIF($5, ''), department),
                updated_at = CURRENT_TIMESTAMP
              WHERE UPPER(facultyid) = UPPER($6)`,
              [v.name || null, v.email || null, v.phone || null, v.designation || null, v.department || null, fid]
            );
            updated++;
          } else {
            await client.query(
              `INSERT INTO faculty (facultyid, name, email, phone, designation, department)
               VALUES ($1, $2, $3, $4, COALESCE(NULLIF($5, ''), 'Assistant Professor'), COALESCE(NULLIF($6, ''), 'CSE'))`,
              [fid, v.name, v.email || null, v.phone || null, v.designation || null, v.department || null]
            );
            // Provision bcrypt-hashed faculty login account if absent
            const existingUser = await client.query(
              'SELECT id FROM users WHERE UPPER(username) = UPPER($1)',
              [fid]
            );
            if (existingUser.rows.length === 0) {
              const hash = await bcrypt.hash(fid, 10);
              await client.query(
                `INSERT INTO users (username, email, password_hash, role, is_active)
                 VALUES ($1, $2, $3, 'faculty', TRUE)
                 ON CONFLICT (username) DO NOTHING`,
                [fid.toLowerCase(), v.email ? v.email.toLowerCase() : null, hash]
              );
            }
            inserted++;
          }
        }
      } else if (ctx.importType === 'ENROLLMENT') {
        const batchRes = await client.query<{ id: string; batch_name: string }>('SELECT id::text AS id, batch_name FROM academic_batches');
        const batchByName = new Map(batchRes.rows.map((b) => [b.batch_name.trim().toLowerCase(), b.id]));
        const secRes = await client.query<{ id: string; academic_batch_id: string; section_name: string }>(
          'SELECT id::text AS id, academic_batch_id::text AS academic_batch_id, section_name FROM sections'
        );
        const secMap = new Map(secRes.rows.map((s) => [`${s.academic_batch_id}:${s.section_name.trim().toUpperCase()}`, s.id]));

        for (const row of validRows) {
          const v = row.values;
          const ht = String(v.hallTicketNumber).toUpperCase();
          const stRes = await client.query<{ id: string }>('SELECT id::text AS id FROM students WHERE UPPER(hall_ticket_number) = UPPER($1)', [ht]);
          if (stRes.rows.length === 0) {
            skipped++;
            errorReport.push({
              rowNumber: row.rowNumber,
              identifier: ht,
              reason: 'Student not found in database (import Student Master first)',
              errors: ['Student not found in database'],
            });
            continue;
          }
          const studentId = stRes.rows[0].id;
          const batchId =
            (v.batchName ? batchByName.get(String(v.batchName).trim().toLowerCase()) : undefined) ||
            (ctx.batchId ? String(ctx.batchId) : undefined);

          if (!batchId) {
            skipped++;
            errorReport.push({
              rowNumber: row.rowNumber,
              identifier: ht,
              reason: 'Academic batch could not be resolved (select a batch or provide a valid Batch Name)',
              errors: ['Academic batch not resolved'],
            });
            continue;
          }

          let sectionId: string | null = ctx.sectionId ? String(ctx.sectionId) : null;
          if (v.sectionName) {
            const key = `${batchId}:${String(v.sectionName).trim().toUpperCase()}`;
            sectionId = secMap.get(key) || sectionId;
          }

          const exEnr = await client.query(
            'SELECT id FROM student_academic_enrollments WHERE student_id = $1::bigint AND academic_batch_id = $2::bigint',
            [studentId, batchId]
          );
          if (exEnr.rows.length > 0) {
            await client.query(
              `UPDATE student_academic_enrollments SET
                section_id = COALESCE($1::bigint, section_id),
                enrollment_status = COALESCE(NULLIF($2, ''), enrollment_status)
               WHERE student_id = $3::bigint AND academic_batch_id = $4::bigint`,
              [sectionId, v.enrollmentStatus || null, studentId, batchId]
            );
            updated++;
          } else {
            await client.query(
              `INSERT INTO student_academic_enrollments (student_id, academic_batch_id, section_id, enrollment_status)
               VALUES ($1::bigint, $2::bigint, $3::bigint, COALESCE(NULLIF($4, ''), 'ACTIVE'))`,
              [studentId, batchId, sectionId, v.enrollmentStatus || null]
            );
            inserted++;
          }
        }
      } else if (ctx.importType === 'EXAMINATION_RESULT') {
        if (!ctx.examinationId) {
          throw ApiError.badRequest('EXAMINATION_ID_REQUIRED: Select a target examination before importing marks.');
        }
        const examRes = await client.query<{
          id: string;
          semester_id: string;
          semester_number: number;
          academic_session_id: string;
          session_name: string;
        }>(
          `SELECT
             e.id::text AS id,
             e.semester_id::text AS semester_id,
             sem.semester_number,
             e.academic_session_id::text AS academic_session_id,
             sess.session_name
           FROM examinations e
           JOIN semesters sem ON sem.id = e.semester_id
           JOIN academic_sessions sess ON sess.id = e.academic_session_id
           WHERE e.id = $1::bigint`,
          [ctx.examinationId]
        );
        if (examRes.rows.length === 0) {
          throw ApiError.badRequest(`Examination ID ${ctx.examinationId} not found.`);
        }
        const exam = examRes.rows[0];
        const examSemLabel = semesterNumberToLabel(exam.semester_number);
        const examAyLabel = normalizeAcademicYear(exam.session_name);

        for (const row of validRows) {
          const v = row.values;
          const ht = String(v.hallTicketNumber).toUpperCase();
          const stRes = await client.query<{ id: string }>('SELECT id::text AS id FROM students WHERE UPPER(hall_ticket_number) = UPPER($1)', [ht]);
          if (stRes.rows.length === 0) {
            skipped++;
            errorReport.push({
              rowNumber: row.rowNumber,
              identifier: row.identifier,
              reason: `Student "${ht}" not found in database`,
              errors: [`Student "${ht}" not found`],
            });
            continue;
          }
          const studentId = stRes.rows[0].id;
          const subCode = String(v.subjectCode).trim().toUpperCase();
          const subName = String(v.subjectName || subCode).trim();
          const subCredits =
            v.credits !== null && v.credits !== undefined && !Number.isNaN(Number(v.credits))
              ? Math.round(Number(v.credits))
              : null;
          await client.query(
            `INSERT INTO subjects (
               subject_code, subject_name, semester, academic_year, credits, isactive
             ) VALUES ($1, $2, $3, $4, COALESCE($5::integer, 4), 1)
             ON CONFLICT (subject_code) DO UPDATE SET
               semester = COALESCE(NULLIF(TRIM(subjects.semester), ''), EXCLUDED.semester),
               academic_year = COALESCE(NULLIF(TRIM(subjects.academic_year), ''), EXCLUDED.academic_year)`,
            [subCode, subName, examSemLabel, examAyLabel, subCredits]
          );
          const subRes = await client.query<{ id: string }>(
            'SELECT id::text AS id FROM subjects WHERE UPPER(subject_code) = UPPER($1)',
            [subCode]
          );
          const subjectId = subRes.rows[0].id;

          const totalMarks =
            v.totalMarks !== null && v.totalMarks !== undefined
              ? v.totalMarks
              : (v.internalMarks ?? 0) + (v.externalMarks ?? 0);
          const resultStatus =
            v.resultStatus
              ? String(v.resultStatus).toUpperCase()
              : v.grade && String(v.grade).toUpperCase() === 'F'
                ? 'FAIL'
                : 'PASS';

          const exRes = await client.query(
            'SELECT id FROM exam_results WHERE student_id = $1::bigint AND subject_id = $2::bigint AND examination_id = $3::bigint',
            [studentId, subjectId, exam.id]
          );
          if (exRes.rows.length > 0) {
            await client.query(
              `UPDATE exam_results SET
                internal_marks = COALESCE($1::numeric, internal_marks),
                external_marks = COALESCE($2::numeric, external_marks),
                total_marks = COALESCE($3::numeric, total_marks),
                grade = COALESCE(NULLIF($4, ''), grade),
                result_status = COALESCE(NULLIF($5, ''), result_status)
               WHERE student_id = $6::bigint AND subject_id = $7::bigint AND examination_id = $8::bigint`,
              [v.internalMarks ?? null, v.externalMarks ?? null, totalMarks, v.grade || null, resultStatus, studentId, subjectId, exam.id]
            );
            updated++;
          } else {
            await client.query(
              `INSERT INTO exam_results (
                student_id, subject_id, examination_id, internal_marks, external_marks, total_marks, grade, result_status
              ) VALUES ($1::bigint, $2::bigint, $3::bigint, $4::numeric, $5::numeric, $6::numeric, $7, $8)`,
              [studentId, subjectId, exam.id, v.internalMarks ?? null, v.externalMarks ?? null, totalMarks, v.grade || null, resultStatus]
            );
            inserted++;
          }

          if (v.sgpa !== null && v.sgpa !== undefined) {
            await client.query(
              `INSERT INTO student_semester_results (
                student_id, examination_id, semester_id, academic_session_id, sgpa, cgpa, overall_result
              ) VALUES ($1::bigint, $2::bigint, $3::bigint, $4::bigint, $5::numeric, $6::numeric, $7)
              ON CONFLICT (student_id, semester_id, examination_id) DO UPDATE SET
                sgpa = COALESCE(EXCLUDED.sgpa, student_semester_results.sgpa),
                cgpa = COALESCE(EXCLUDED.cgpa, student_semester_results.cgpa),
                overall_result = COALESCE(EXCLUDED.overall_result, student_semester_results.overall_result)`,
              [studentId, exam.id, exam.semester_id, exam.academic_session_id, v.sgpa, v.cgpa ?? null, resultStatus]
            );
          }
        }
      } else if (ctx.importType === 'ATTENDANCE') {
        for (const row of validRows) {
          const v = row.values;
          const ht = String(v.hallTicketNumber).toUpperCase();
          const subCode = String(v.subjectCode).toUpperCase();
          const stRes = await client.query<{ id: string }>('SELECT id::text AS id FROM students WHERE UPPER(hall_ticket_number) = UPPER($1)', [ht]);
          const subRes = await client.query<{ id: string }>('SELECT id::text AS id FROM subjects WHERE UPPER(subject_code) = UPPER($1)', [subCode]);
          if (stRes.rows.length === 0 || subRes.rows.length === 0) {
            skipped++;
            errorReport.push({
              rowNumber: row.rowNumber,
              identifier: row.identifier,
              reason: stRes.rows.length === 0 ? `Student "${ht}" not found` : `Subject "${subCode}" not found`,
              errors: ['Referenced entity missing'],
            });
            continue;
          }
          const studentId = stRes.rows[0].id;
          const subjectId = subRes.rows[0].id;

          let sessionRes = await client.query<{ id: string }>(
            'SELECT id::text AS id FROM attendance_sessions WHERE subject_id = $1::bigint AND attendance_date = $2::date LIMIT 1',
            [subjectId, v.date]
          );
          let sessionId: string;
          if (sessionRes.rows.length > 0) {
            sessionId = sessionRes.rows[0].id;
          } else {
            const insSess = await client.query<{ id: string }>(
              `INSERT INTO attendance_sessions (subject_id, attendance_date, period_number, faculty_user_id)
               VALUES ($1::bigint, $2::date, 1, $3::bigint)
               RETURNING id::text AS id`,
              [subjectId, v.date, ctx.uploadedByUserId || null]
            );
            sessionId = insSess.rows[0].id;
          }

          const exRec = await client.query(
            'SELECT id FROM attendance_records WHERE attendance_session_id = $1::bigint AND student_id = $2::bigint',
            [sessionId, studentId]
          );
          if (exRec.rows.length > 0) {
            await client.query(
              'UPDATE attendance_records SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE attendance_session_id = $2::bigint AND student_id = $3::bigint',
              [v.status, sessionId, studentId]
            );
            updated++;
          } else {
            await client.query(
              'INSERT INTO attendance_records (attendance_session_id, student_id, status) VALUES ($1::bigint, $2::bigint, $3)',
              [sessionId, studentId, v.status]
            );
            inserted++;
          }
        }
      }

      const failedCount = errorReport.length;
      const auditRes = await client.query<{ id: string }>(
        `INSERT INTO excel_uploads (
          file_name, file_hash, examination_id, upload_status,
          total_rows, successful_rows, failed_rows,
          import_type, sheet_name, uploaded_by_user_id, uploaded_by_name,
          inserted_rows, updated_rows, skipped_rows, duplicate_rows,
          column_mapping, error_report, error_message
        ) VALUES (
          $1, $2, $3::bigint, 'COMPLETED',
          $4, $5, $6,
          $7, $8, $9::bigint, $10,
          $11, $12, $13, $14,
          $15::jsonb, $16::jsonb, $17
        ) RETURNING id::text AS id`,
        [
          staged.fileName,
          staged.fileHash,
          ctx.examinationId || null,
          parsedRows.length,
          inserted + updated,
          failedCount,
          ctx.importType,
          ctx.sheetName,
          ctx.uploadedByUserId || null,
          ctx.uploadedByName || 'admin',
          inserted,
          updated,
          skipped,
          duplicateCount,
          JSON.stringify(ctx.mapping),
          JSON.stringify(errorReport.slice(0, 500)),
          failedCount > 0 ? `${failedCount} row(s) rejected or skipped. Download error report for details.` : null,
        ]
      );

      await client.query('COMMIT');
      workbookStaging.remove(ctx.token);

      // Automatically bulk-provision linked student accounts after commit (retry-safe, non-blocking)
      let accountsProvisioned = 0;
      let provisionedCredentials: Array<{
        studentId: string;
        hallTicketNumber: string;
        fullName: string;
        username: string;
        temporaryPassword: string;
      }> = [];
      let accountProvisioningError: string | null = null;

      if (ctx.importType === 'STUDENT_MASTER' && newlyInsertedStudentIds.length > 0) {
        try {
          const provRes = await accountProvisioningService.provisionBulk({
            mode: 'EXCEL_IMPORT',
            studentIds: newlyInsertedStudentIds,
            triggeredByUserId: ctx.uploadedByUserId,
            triggeredByName: ctx.uploadedByName || 'admin',
            includeCredentials: true,
          });
          accountsProvisioned = provRes.createdCount;
          provisionedCredentials = provRes.credentials;
        } catch (provErr: any) {
          logger.error('Post-import student account provisioning failed (students preserved, retryable from Admin -> Student Accounts):', provErr);
          accountProvisioningError = 'Students imported, but automatic account provisioning failed. Retry from Student Accounts.';
        }
      }

      return {
        uploadId: auditRes.rows[0].id,
        fileName: staged.fileName,
        sheetName: ctx.sheetName,
        importType: ctx.importType,
        totalRows: parsedRows.length,
        inserted,
        updated,
        skipped,
        duplicates: duplicateCount,
        failed: failedCount,
        hasErrorReport: errorReport.length > 0,
        accountsProvisioned,
        provisionedCredentials,
        accountProvisioningError,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      logger.error('Universal Excel import failed (rolled back):', err);

      // Best-effort failed audit entry outside transaction
      try {
        await query(
          `INSERT INTO excel_uploads (
            file_name, file_hash, upload_status, total_rows, successful_rows, failed_rows,
            import_type, sheet_name, uploaded_by_user_id, uploaded_by_name, error_message
          ) VALUES ($1, $2, 'FAILED', $3, 0, $3, $4, $5, $6::bigint, $7, $8)`,
          [
            staged.fileName,
            staged.fileHash,
            parsedRows.length,
            ctx.importType,
            ctx.sheetName,
            ctx.uploadedByUserId || null,
            ctx.uploadedByName || 'admin',
            err instanceof Error ? err.message.slice(0, 500) : 'Import failed',
          ]
        );
      } catch {
        // Do not mask original error
      }

      if (err instanceof ApiError) throw err;
      throw ApiError.internal('Database transaction failed while importing spreadsheet. All changes were rolled back.');
    } finally {
      client.release();
    }
  },

  getEnrichedHistory: async () => {
    const res = await query(`
      SELECT
        u.id::text AS id,
        u.file_name AS "fileName",
        u.file_hash AS "fileHash",
        u.examination_id::text AS "examinationId",
        e.exam_name AS "examinationName",
        u.upload_status AS "uploadStatus",
        u.total_rows AS "totalRows",
        u.successful_rows AS "successfulRows",
        u.failed_rows AS "failedRows",
        u.import_type AS "importType",
        u.sheet_name AS "sheetName",
        u.uploaded_by_name AS "uploadedBy",
        COALESCE(u.inserted_rows, 0) AS "insertedRows",
        COALESCE(u.updated_rows, 0) AS "updatedRows",
        COALESCE(u.skipped_rows, 0) AS "skippedRows",
        COALESCE(u.duplicate_rows, 0) AS "duplicateRows",
        u.error_message AS "errorMessage",
        (u.error_report IS NOT NULL AND jsonb_array_length(u.error_report) > 0) AS "hasErrorReport",
        u.uploaded_at::text AS "uploadedAt"
      FROM excel_uploads u
      LEFT JOIN examinations e ON u.examination_id = e.id
      ORDER BY u.uploaded_at DESC
      LIMIT 100
    `);
    return res.rows;
  },

  getErrorReportCsv: async (uploadId: number): Promise<{ fileName: string; csv: string }> => {
    const res = await query<{ file_name: string; error_report: RowValidationError[] | null }>(
      'SELECT file_name, error_report FROM excel_uploads WHERE id = $1::bigint',
      [uploadId]
    );
    if (res.rows.length === 0) {
      throw ApiError.notFound('Upload history record not found.');
    }
    const row = res.rows[0];
    const errors = Array.isArray(row.error_report) ? row.error_report : [];
    const header = ['Row Number', 'Identifier', 'Reason'].join(',');
    const lines = errors.map((e) =>
      [csvEscape(e.rowNumber), csvEscape(e.identifier), csvEscape(e.reason)].join(',')
    );
    return {
      fileName: `import_errors_${uploadId}_${row.file_name.replace(/[^a-zA-Z0-9._-]/g, '_')}.csv`,
      csv: [header, ...lines].join('\n'),
    };
  },
};
