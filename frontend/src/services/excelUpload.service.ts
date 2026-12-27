import { api } from './api';

export type ExcelFileType = 'STUDENT_MASTER' | 'EXAMINATION_RESULT';

export interface DetectionResult {
  fileType: ExcelFileType | 'UNKNOWN';
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  sheetName: string;
  reasons: string[];
}

export interface StudentMasterPreviewData {
  importToken: string;
  fileType: 'STUDENT_MASTER';
  fileName: string;
  fileHash: string;
  detection: DetectionResult;
  metadata: {
    course?: string;
    branch?: string;
    semester?: string;
    batch?: string;
    section?: string;
  };
  summary: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    duplicateRows: number;
  };
  preview: Array<{
    rowNumber: number;
    hallTicketNumber: string;
    fullName: string;
    gender: string | null;
    dateOfBirth: string | null;
    email: string | null;
    phoneNumber: string | null;
  }>;
  validationErrors: Array<{
    rowNumber: number;
    hallTicketNumber?: string;
    errors: string[];
  }>;
}

export interface ExaminationResultPreviewData {
  importToken: string;
  fileType: 'EXAMINATION_RESULT';
  fileName: string;
  fileHash: string;
  detection: DetectionResult;
  metadata: {
    examinationName?: string;
    academicSession?: string;
    semester?: string;
    semesterNumber?: number;
    examType?: 'REGULAR' | 'SUPPLEMENTARY';
    examinationType?: 'REGULAR' | 'SUPPLEMENTARY';
    branch?: string;
    regulation?: string;
  };
  detectedSubjects: Array<{
    subjectCode: string;
    hasInternal: boolean;
    hasExternal: boolean;
    hasTotal: boolean;
    hasGrade: boolean;
  }>;
  summary: {
    totalStudents: number;
    validStudents: number;
    invalidStudents: number;
    totalSubjectScores: number;
    errorSummary?: Record<string, number>;
  };
  preview: Array<{
    rowNumber: number;
    hallTicketNumber: string;
    subjectCount: number;
    sampleScores: Array<{
      subjectCode: string;
      internalMarks: number | null;
      externalMarks: number | null;
      totalMarks: number | null;
      grade: string | null;
      resultStatus: string;
    }>;
    sgpa: number | null;
    cgpa: number | null;
    overallResult: string | null;
  }>;
  validationErrors: Array<{
    rowNumber: number;
    hallTicketNumber?: string;
    status?: string;
    reason?: string;
    errors: string[];
  }>;
}

export type ExcelPreviewResponse = StudentMasterPreviewData | ExaminationResultPreviewData;

export interface StudentMasterImportResult {
  fileName: string;
  totalStudentsInExcel: number;
  insertedStudents: number;
  skippedStudents: number;
  enrolledStudents: number;
  batchId?: number;
  sectionId?: number;
  skippedDetails?: Array<{ hallTicket: string; reason: string }>;
}

export interface ExaminationImportResult {
  fileName: string;
  examinationId: number;
  examinationName: string;
  totalStudentsInExcel: number;
  studentsProcessed: number;
  resultsInserted: number;
  resultsSkipped: number;
  semesterSummariesInserted: number;
  studentsNotFound: string[];
  subjectsNotFound: string[];
}

export interface UploadHistoryItem {
  id: string;
  fileName: string;
  fileHash: string;
  examinationId?: string;
  examinationName?: string;
  examType?: 'REGULAR' | 'SUPPLEMENTARY';
  semesterNumber?: number;
  semesterName?: string;
  importType?: string;
  sheetName?: string;
  uploadedBy?: string;
  insertedRows?: number;
  updatedRows?: number;
  skippedRows?: number;
  duplicateRows?: number;
  hasErrorReport?: boolean;
  uploadStatus: 'UPLOADED' | 'VALIDATING' | 'VALIDATED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  totalRows: number;
  successfulRows: number;
  failedRows: number;
  errorMessage?: string;
  uploadedAt: string;
}

export type UniversalImportType =
  | 'STUDENT_MASTER'
  | 'EXAMINATION_RESULT'
  | 'ATTENDANCE'
  | 'SUBJECTS'
  | 'FACULTY'
  | 'ENROLLMENT';

export interface ImportFieldSchema {
  key: string;
  label: string;
  required: boolean;
  uniqueKey: boolean;
  type: string;
  group: string;
  sensitive: boolean;
}

export interface ImportTypeSchema {
  type: UniversalImportType;
  label: string;
  description: string;
  supportsExtraData: boolean;
  requiresBatchContext: boolean;
  requiresExamContext: boolean;
  fields: ImportFieldSchema[];
}

export interface ColumnInspection {
  index: number;
  header: string;
  sampleValues: string[];
  nonEmptyCount: number;
  inferredType: string;
  suggestedField: string | null;
}

export interface SheetInspection {
  sheetName: string;
  totalRows: number;
  nonEmptyRows: number;
  headerRowIndex: number;
  detectedType: UniversalImportType;
  isWideExamFormat: boolean;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  reasons: string[];
  columns: ColumnInspection[];
  unmappedColumns: string[];
}

export interface UniversalInspectResponse {
  token: string;
  fileHash: string;
  fileName: string;
  recommendedSheet: string;
  sheets: SheetInspection[];
  schemas: ImportTypeSchema[];
}

export interface ColumnMappingEntry {
  columnIndex: number;
  header: string;
  targetField: string;
}

export interface UniversalPreviewResponse {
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
  validationErrors: Array<{
    rowNumber: number;
    identifier: string;
    reason: string;
    errors: string[];
  }>;
}

export interface UniversalImportResult {
  uploadId: string;
  fileName: string;
  sheetName: string;
  importType: UniversalImportType;
  totalRows: number;
  inserted: number;
  updated: number;
  skipped: number;
  duplicates: number;
  failed: number;
  hasErrorReport: boolean;
  accountsProvisioned?: number;
  provisionedCredentials?: Array<{
    studentId: string;
    hallTicketNumber: string;
    fullName: string;
    username: string;
    temporaryPassword: string;
  }>;
  accountProvisioningError?: string | null;
}

export const excelUploadService = {
  /**
   * Uploads spreadsheet to generate a preview and receive a secure staging token.
   */
  previewFile: async (file: File): Promise<ExcelPreviewResponse> => {
    const formData = new FormData();
    formData.append('file', file);

    const res: any = await api.post('/excel-upload/preview', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return res.data;
  },

  /**
   * Confirms import using staged token and contextual IDs.
   */
  confirmImport: async (payload: {
    token: string;
    batchId?: number;
    sectionId?: number;
    examinationId?: number;
  }): Promise<StudentMasterImportResult | ExaminationImportResult> => {
    const res: any = await api.post('/excel-upload/import', payload);
    return res.data;
  },

  /**
   * Universal: Inspects all worksheets, headers, sample values, and auto-suggested mappings.
   */
  inspectUniversalWorkbook: async (file: File): Promise<UniversalInspectResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const res: any = await api.post('/excel-upload/universal/inspect', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  /**
   * Universal: Re-inspects a worksheet with custom header row or target import type.
   */
  inspectUniversalSheet: async (payload: {
    token: string;
    sheetName: string;
    headerRowIndex?: number;
    importType?: UniversalImportType;
  }): Promise<SheetInspection> => {
    const res: any = await api.post('/excel-upload/universal/inspect-sheet', payload);
    return res.data;
  },

  /**
   * Universal: Validates all rows using manual/automatic column mapping and previews changes.
   */
  previewUniversalImport: async (payload: {
    token: string;
    sheetName: string;
    headerRowIndex: number;
    importType: UniversalImportType;
    mapping: ColumnMappingEntry[];
  }): Promise<UniversalPreviewResponse> => {
    const res: any = await api.post('/excel-upload/universal/preview', payload);
    return res.data;
  },

  /**
   * Universal: Executes atomic transactional import with safe merge.
   */
  confirmUniversalImport: async (payload: {
    token: string;
    sheetName: string;
    headerRowIndex: number;
    importType: UniversalImportType;
    mapping: ColumnMappingEntry[];
    batchId?: number;
    sectionId?: number;
    examinationId?: number;
  }): Promise<UniversalImportResult> => {
    const res: any = await api.post('/excel-upload/universal/import', payload);
    return res.data;
  },

  /**
   * Downloads rejected/skipped row errors as CSV.
   */
  downloadErrorReport: async (uploadId: string, fallbackName?: string): Promise<void> => {
    const response = await api.get(`/excel-upload/history/${uploadId}/errors`, {
      responseType: 'blob',
    });
    const blob = new Blob([response as any], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `acanexa_import_errors_${uploadId}_${fallbackName || 'report'}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  /**
   * Retrieves past upload history audit logs from PostgreSQL.
   */
  getUploadHistory: async (): Promise<UploadHistoryItem[]> => {
    const res: any = await api.get('/excel-upload/history');
    return res.data || [];
  },
};
