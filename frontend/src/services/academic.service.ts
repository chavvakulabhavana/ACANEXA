import { api } from './api';

export interface DepartmentItem {
  id: string;
  departmentCode: string;
  departmentName: string;
  hodName?: string;
  contactEmail?: string;
  contactPhone?: string;
}

export interface ProgramItem {
  id: string;
  programCode: string;
  programName: string;
  departmentId: string;
  departmentCode?: string;
  departmentName?: string;
  degree: string;
  durationYears: number;
}

export interface AcademicBatchItem {
  id: string;
  batchName: string;
  startYear: number;
  expectedCompletionYear: number;
  programId: string;
  programCode?: string;
  programName?: string;
}

export interface SectionItem {
  id: string;
  sectionName: string;
  academicBatchId: string;
  batchName?: string;
}

export interface AcademicSessionItem {
  id: string;
  sessionName: string;
  startDate: string;
  endDate: string;
}

export interface SemesterItem {
  id: string;
  semesterNumber: number;
  semesterName: string;
}

export const academicService = {
  getDepartments: async (): Promise<DepartmentItem[]> => {
    const res: any = await api.get('/departments');
    const list = res.data || [];
    return list.map((d: any) => ({
      id: String(d.id),
      departmentCode: d.departmentCode ?? d.department_code ?? '',
      departmentName: d.departmentName ?? d.department_name ?? 'Department',
      hodName: d.hodName ?? d.hod_name,
      contactEmail: d.contactEmail ?? d.contact_email,
      contactPhone: d.contactPhone ?? d.contact_phone,
    }));
  },

  getPrograms: async (departmentId?: string | number): Promise<ProgramItem[]> => {
    const params = departmentId ? { departmentId } : {};
    const res: any = await api.get('/programs', { params });
    const list = res.data || [];
    return list.map((p: any) => ({
      id: String(p.id),
      programCode: p.programCode ?? p.program_code ?? '',
      programName: p.programName ?? p.program_name ?? '',
      departmentId: String(p.departmentId ?? p.department_id ?? ''),
      departmentCode: p.departmentCode ?? p.department_code,
      departmentName: p.departmentName ?? p.department_name,
      degree: p.degree || 'B.Tech',
      durationYears: Number(p.durationYears ?? p.duration_years ?? 4),
    }));
  },

  getBatches: async (programId?: string | number): Promise<AcademicBatchItem[]> => {
    const params = programId ? { programId } : {};
    const res: any = await api.get('/academic-batches', { params });
    const list = res.data || [];
    return list.map((b: any) => ({
      id: String(b.id),
      batchName: b.batchName ?? b.batch_name ?? '',
      startYear: Number(b.startYear ?? b.start_year ?? 0),
      expectedCompletionYear: Number(b.expectedCompletionYear ?? b.expected_completion_year ?? 0),
      programId: String(b.programId ?? b.program_id ?? ''),
      programCode: b.programCode ?? b.program_code,
      programName: b.programName ?? b.program_name,
    }));
  },

  getSections: async (batchId?: string | number): Promise<SectionItem[]> => {
    const params = batchId ? { batchId } : {};
    const res: any = await api.get('/sections', { params });
    const list = res.data || [];
    return list.map((s: any) => ({
      id: String(s.id),
      sectionName: s.sectionName ?? s.section_name ?? '',
      academicBatchId: String(s.academicBatchId ?? s.academic_batch_id ?? ''),
      batchName: s.batchName ?? s.batch_name,
    }));
  },

  getSessions: async (): Promise<AcademicSessionItem[]> => {
    const res: any = await api.get('/academic-sessions');
    const list = res.data || [];
    return list.map((sess: any) => ({
      id: String(sess.id),
      sessionName: sess.sessionName ?? sess.session_name ?? 'Academic Session',
      startDate: sess.startDate ?? sess.start_date ?? '',
      endDate: sess.endDate ?? sess.end_date ?? '',
    }));
  },

  getSemesters: async (): Promise<SemesterItem[]> => {
    const res: any = await api.get('/semesters');
    const list = res.data || [];
    return list.map((s: any) => ({
      id: String(s.id),
      semesterNumber: Number(s.semesterNumber ?? s.semester_number ?? 0),
      semesterName: s.semesterName ?? s.semester_name ?? `Semester ${s.semesterNumber ?? s.semester_number}`,
    }));
  },
};
