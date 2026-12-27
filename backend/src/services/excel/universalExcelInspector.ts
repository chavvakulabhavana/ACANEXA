import * as xlsx from 'xlsx';
import {
  IMPORT_SCHEMAS,
  UniversalImportType,
  matchHeaderToField,
  normalizeToken,
} from './importSchemaRegistry';

export interface ColumnInspection {
  index: number;
  header: string;
  sampleValues: string[];
  nonEmptyCount: number;
  inferredType: 'date' | 'number' | 'email' | 'phone' | 'text';
  suggestedField: string | null; // target field key or null
}

export interface SheetInspection {
  sheetName: string;
  totalRows: number;
  nonEmptyRows: number;
  headerRowIndex: number; // 0-based index
  detectedType: UniversalImportType;
  isWideExamFormat: boolean;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  reasons: string[];
  columns: ColumnInspection[];
  unmappedColumns: string[];
}

export interface WorkbookInspectionResult {
  fileName: string;
  sheets: SheetInspection[];
  recommendedSheet: string;
}

/** Robust flexible date parser supporting Excel serials, DD-MM-YYYY, DD/MM/YYYY, YYYY-MM-DD, and ISO strings */
export function parseFlexibleDate(val: unknown): string | null {
  if (val === null || val === undefined || val === '') return null;

  if (typeof val === 'number' && val > 1 && val < 100000) {
    const parsed = xlsx.SSF.parse_date_code(val);
    if (parsed && parsed.y >= 1900 && parsed.y <= 2100) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }

  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const str = String(val).trim();
  if (!str) return null;

  // YYYY-MM-DD or YYYY/MM/DD (must check before DD-MM-YYYY)
  const ymd = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (ymd) {
    const y = Number(ymd[1]);
    const m = Number(ymd[2]);
    const d = Number(ymd[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 1900 && y <= 2100) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY
  const dmy = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = Number(dmy[2]);
    const y = Number(dmy[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 1900 && y <= 2100) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // Numeric string Excel serial
  if (/^\d{5}(\.\d+)?$/.test(str)) {
    const serial = Number(str);
    const parsed = xlsx.SSF.parse_date_code(serial);
    if (parsed && parsed.y >= 1900 && parsed.y <= 2100) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }

  const fallback = new Date(str);
  if (!isNaN(fallback.getTime())) {
    const y = fallback.getFullYear();
    if (y >= 1900 && y <= 2100) {
      return fallback.toISOString().split('T')[0];
    }
  }

  return null;
}

export function normalizeGender(val: unknown): string | null {
  const s = String(val ?? '').trim().toLowerCase();
  if (!s) return null;
  if (s === 'm' || s.startsWith('male') || s === 'boy') return 'Male';
  if (s === 'f' || s.startsWith('female') || s === 'girl') return 'Female';
  if (s.startsWith('other') || s === 'o' || s.startsWith('trans') || s.startsWith('non')) return 'Other';
  return String(val).trim();
}

export function normalizePhone(val: unknown): { value: string | null; valid: boolean } {
  if (val === null || val === undefined || String(val).trim() === '') {
    return { value: null, valid: true };
  }
  const raw = String(val).trim().replace(/\.0+$/, '');
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return { value: digits, valid: true };
  if (digits.length === 12 && digits.startsWith('91')) return { value: digits.slice(2), valid: true };
  if (digits.length >= 7 && digits.length <= 15) return { value: digits, valid: true };
  return { value: null, valid: false };
}

export function normalizePercentage(val: unknown): { value: number | null; valid: boolean } {
  if (val === null || val === undefined || String(val).trim() === '') {
    return { value: null, valid: true };
  }
  const cleaned = String(val).trim().replace(/%$/, '').trim();
  const num = Number(cleaned);
  if (isNaN(num)) return { value: null, valid: false };
  // Allow GPA-like 0..10 values as well as 0..100 percentages
  if (num < 0 || num > 100) return { value: null, valid: false };
  return { value: Math.round(num * 100) / 100, valid: true };
}

export function normalizeAadhaar(val: unknown): { value: string | null; valid: boolean } {
  if (val === null || val === undefined || String(val).trim() === '') {
    return { value: null, valid: true };
  }
  const digits = String(val).trim().replace(/\.0+$/, '').replace(/\D/g, '');
  if (digits.length === 12) return { value: digits, valid: true };
  return { value: null, valid: false };
}

function inferValueType(samples: string[]): 'date' | 'number' | 'email' | 'phone' | 'text' {
  const nonEmpty = samples.filter(Boolean);
  if (nonEmpty.length === 0) return 'text';
  if (nonEmpty.every((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))) return 'email';
  if (nonEmpty.every((s) => /^\d{10}$/.test(s.replace(/\D/g, '')) && s.replace(/[\s\-+()]/g, '').length >= 10)) return 'phone';
  if (nonEmpty.every((s) => /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4})$/.test(s))) return 'date';
  if (nonEmpty.every((s) => /^-?\d+(\.\d+)?%?$/.test(s))) return 'number';
  return 'text';
}

function detectWideExamHeader(rawRows: unknown[][]): boolean {
  let intCount = 0;
  let extCount = 0;
  for (let r = 0; r < Math.min(12, rawRows.length); r++) {
    const row = rawRows[r] || [];
    for (const cell of row) {
      const str = String(cell ?? '').trim().toUpperCase();
      if (str === 'INT' || str === 'INTERNAL' || str.endsWith(' INT')) intCount++;
      if (str === 'EXT' || str === 'EXTERNAL' || str.endsWith(' EXT')) extCount++;
    }
  }
  return intCount >= 2 && extCount >= 2;
}

/**
 * Automatically finds the most likely table header row among the top 20 rows.
 */
export function detectHeaderRowIndex(rawRows: unknown[][]): number {
  let bestIdx = 0;
  let bestScore = -1;
  const maxScan = Math.min(20, rawRows.length);

  for (let r = 0; r < maxScan; r++) {
    const row = rawRows[r] || [];
    const nonEmptyCells = row.map((c) => String(c ?? '').trim()).filter(Boolean);
    if (nonEmptyCells.length < 2) continue;

    // Penalize pure numeric rows
    const textCells = nonEmptyCells.filter((c) => /[a-zA-Z]/.test(c));
    if (textCells.length < 2) continue;

    let score = textCells.length;
    const joined = nonEmptyCells.map((c) => normalizeToken(c));

    // Reward known header keywords
    const keyTerms = [
      'htno', 'hall ticket', 'roll', 'student', 'name', 'email', 'mobile', 'phone',
      'gender', 'dob', 'birth', 'father', 'mother', 'address', 'aadhaar', 'aadhar',
      'subject', 'code', 'internal', 'external', 'total', 'grade', 'sgpa', 'cgpa',
      'faculty', 'designation', 'department', 'branch', 'batch', 'section', 'date', 'status', 'credits',
    ];
    for (const cell of joined) {
      if (keyTerms.some((t) => cell.includes(t))) score += 3;
    }

    // Prefer rows that have a reasonably populated row below them
    const nextRow = rawRows[r + 1] || [];
    const nextNonEmpty = nextRow.filter((c) => String(c ?? '').trim() !== '').length;
    if (nextNonEmpty >= Math.max(2, Math.floor(nonEmptyCells.length * 0.5))) {
      score += 4;
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = r;
    }
  }

  return bestIdx;
}

/**
 * Inspects a single worksheet at a chosen headerRowIndex and suggests mappings.
 */
export function buildSheetInspection(
  sheetName: string,
  sheet: xlsx.WorkSheet,
  overrideHeaderRowIndex?: number,
  overrideType?: UniversalImportType
): SheetInspection {
  const rawRows: unknown[][] = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  const isWideExamFormat = detectWideExamHeader(rawRows);
  const headerRowIndex =
    typeof overrideHeaderRowIndex === 'number' && overrideHeaderRowIndex >= 0 && overrideHeaderRowIndex < rawRows.length
      ? overrideHeaderRowIndex
      : detectHeaderRowIndex(rawRows);

  const headerRow = (rawRows[headerRowIndex] || []).map((c) => String(c ?? '').trim());
  const dataRows = rawRows
    .slice(headerRowIndex + 1)
    .filter((r) => Array.isArray(r) && r.some((c) => String(c ?? '').trim() !== ''));

  // Determine widest row length so trailing columns aren't missed
  const maxCols = Math.max(
    headerRow.length,
    ...dataRows.slice(0, 50).map((r) => r.length),
    0
  );

  // Score each schema type by how many columns auto-map
  let detectedType: UniversalImportType = overrideType || 'STUDENT_MASTER';
  let confidence: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
  const reasons: string[] = [];

  if (!overrideType) {
    if (isWideExamFormat) {
      detectedType = 'EXAMINATION_RESULT';
      confidence = 'HIGH';
      reasons.push('Detected wide-format repeated internal/external marks columns');
    } else {
      let bestScore = -1;
      for (const schema of Object.values(IMPORT_SCHEMAS)) {
        const used = new Set<string>();
        let matchedCount = 0;
        let requiredMatched = 0;
        const requiredTotal = schema.fields.filter((f) => f.required).length;

        for (let i = 0; i < maxCols; i++) {
          const hdr = headerRow[i] || '';
          if (!hdr) continue;
          const m = matchHeaderToField(hdr, schema, used);
          if (m) {
            used.add(m);
            matchedCount++;
            if (schema.fields.find((f) => f.key === m)?.required) requiredMatched++;
          }
        }

        const score = requiredMatched * 10 + matchedCount * 2 + (requiredMatched === requiredTotal ? 5 : 0);
        if (score > bestScore) {
          bestScore = score;
          detectedType = schema.type;
          confidence = requiredMatched === requiredTotal && matchedCount >= 3 ? 'HIGH' : requiredMatched >= 1 ? 'MEDIUM' : 'LOW';
        }
      }
      reasons.push(`Best schema match based on ${headerRow.filter(Boolean).length} detected column headers`);
    }
  }

  const schema = IMPORT_SCHEMAS[detectedType];
  const usedKeys = new Set<string>();
  const columns: ColumnInspection[] = [];
  const unmappedColumns: string[] = [];

  for (let i = 0; i < maxCols; i++) {
    const rawHeader = headerRow[i] || '';
    const nonEmptySamples: string[] = [];
    let nonEmptyCount = 0;

    for (const row of dataRows) {
      const v = row[i];
      if (v !== null && v !== undefined && String(v).trim() !== '') {
        nonEmptyCount++;
        if (nonEmptySamples.length < 3) {
          nonEmptySamples.push(String(v).trim().slice(0, 60));
        }
      }
    }

    if (!rawHeader && nonEmptyCount === 0) continue;

    const header = rawHeader || `Column ${i + 1}`;
    const suggestedField = matchHeaderToField(header, schema, usedKeys);
    if (suggestedField) usedKeys.add(suggestedField);
    else unmappedColumns.push(header);

    columns.push({
      index: i,
      header,
      sampleValues: nonEmptySamples,
      nonEmptyCount,
      inferredType: inferValueType(nonEmptySamples),
      suggestedField,
    });
  }

  return {
    sheetName,
    totalRows: rawRows.length,
    nonEmptyRows: dataRows.length,
    headerRowIndex,
    detectedType,
    isWideExamFormat,
    confidence,
    reasons,
    columns,
    unmappedColumns,
  };
}

/**
 * Inspects all worksheets in a workbook buffer (.xlsx, .xls, or .csv).
 */
export function inspectWorkbookBuffer(fileName: string, buffer: Buffer): {
  workbook: xlsx.WorkBook;
  inspection: WorkbookInspectionResult;
} {
  const workbook = xlsx.read(buffer, { type: 'buffer', cellDates: false });
  const sheets: SheetInspection[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    sheets.push(buildSheetInspection(sheetName, sheet));
  }

  const recommended =
    sheets.reduce<SheetInspection | null>((best, curr) => {
      if (!best) return curr;
      const rank = { HIGH: 3, MEDIUM: 2, LOW: 1 };
      if (rank[curr.confidence] !== rank[best.confidence]) {
        return rank[curr.confidence] > rank[best.confidence] ? curr : best;
      }
      return curr.nonEmptyRows > best.nonEmptyRows ? curr : best;
    }, null)?.sheetName || workbook.SheetNames[0] || '';

  return {
    workbook,
    inspection: {
      fileName,
      sheets,
      recommendedSheet: recommended,
    },
  };
}
