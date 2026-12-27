import { api } from './api';

export interface OverviewAnalyticsData {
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
  statusMessage: string;
}

export interface DepartmentAnalyticsData {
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

export interface ExaminationPerformanceData {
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
  subjects: Array<{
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
  }>;
}

export interface YearWiseAnalyticsItem {
  year: number;
  yearName: string;
  totalStudents: number;
  studentsWithResults: number;
  passedStudents: number;
  failedStudents: number;
  passPercentage: number | null;
  averageSGPA: number | null;
  averageCGPA: number | null;
  backlogDistribution: {
    zeroBacklogs: number;
    oneBacklog: number;
    twoBacklogs: number;
    threeOrMoreBacklogs: number;
    totalBacklogStudents: number;
  };
  gradeDistribution: {
    'O (9.0 - 10.0)': number;
    'A+ (8.0 - 8.99)': number;
    'A (7.0 - 7.99)': number;
    'B+ (6.0 - 6.99)': number;
    'B (5.5 - 5.99)': number;
    'F / Arrears (< 5.5)': number;
  };
}

export interface YearWiseAnalyticsResponse {
  session: {
    id: number;
    sessionName: string;
    startYear: number;
    isActive: boolean;
  };
  years: YearWiseAnalyticsItem[];
  graduatedCount: number;
  unclassifiedCount: number;
  mismatchCount: number;
}

export interface DrilldownStudent {
  id: string;
  hallTicketNumber: string;
  fullName: string;
  email?: string | null;
  collegeEmail?: string | null;
  phoneNumber?: string | null;
  admissionYear?: number | null;
  htAdmissionYear?: number | null;
  hasMismatch?: boolean;
  classification?: string;
  yearNumber: number | null;
  yearName: string;
  batchName?: string | null;
  programCode?: string | null;
  programName?: string | null;
  currentSemester?: string;
  departmentCode: string | null;
  departmentName: string | null;
  backlogCount: number;
  failedSubjects: Array<{ subjectCode: string; subjectName: string; grade: string; status: string }>;
  sgpa: number | null;
  cgpa: number | null;
  overallResult: string;
}

export interface StudentDrilldownResponse {
  session?: { id: number; sessionName: string; startYear: number; isActive: boolean };
  filter: {
    year: number | string;
    metric: string;
    value: string;
  };
  totalCount: number;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  students: DrilldownStudent[];
}

export const analyticsService = {
  /**
   * Get college-wide overview analytics
   */
  async getOverview(filters?: {
    departmentId?: number | string;
    programId?: number | string;
    academicBatchId?: number | string;
    semesterId?: number | string;
    academicSessionId?: number | string;
    examinationId?: number | string;
  }): Promise<OverviewAnalyticsData> {
    const res = await api.get<OverviewAnalyticsData>('/analytics/overview', { params: filters });
    return (res as any).data || res;
  },

  /**
   * Get department analytics breakdown
   */
  async getDepartments(filters?: { departmentId?: number | string }): Promise<DepartmentAnalyticsData[]> {
    const res = await api.get<DepartmentAnalyticsData[]>('/analytics/departments', { params: filters });
    return (res as any).data || res;
  },

  /**
   * Get examination performance analytics
   */
  async getExamPerformance(examinationId: number | string): Promise<ExaminationPerformanceData> {
    const res = await api.get<ExaminationPerformanceData>(`/analytics/examinations/${examinationId}/performance`);
    return (res as any).data || res;
  },

  /**
   * Get session-aware Year-Wise Analytics
   */
  async getYearWise(
    departmentId?: string | number,
    academicSessionId?: string | number
  ): Promise<YearWiseAnalyticsResponse> {
    const params: Record<string, any> = {};
    if (departmentId) params.departmentId = departmentId;
    if (academicSessionId) params.academicSessionId = academicSessionId;
    const res = await api.get<YearWiseAnalyticsResponse>('/analytics/year-wise', { params });
    const raw: any = (res as any).data || res;
    if (Array.isArray(raw)) {
      return {
        session: { id: 0, sessionName: 'Active Session', startYear: new Date().getFullYear(), isActive: true },
        years: raw,
        graduatedCount: 0,
        unclassifiedCount: 0,
        mismatchCount: 0,
      };
    }
    return raw;
  },

  /**
   * Get paginated students for a clicked bar / year / review bucket
   */
  async getStudentsDrilldown(params: {
    year?: string | number;
    metric: 'backlog' | 'grade' | 'year' | 'unclassified' | 'graduated' | 'mismatch';
    value?: string;
    search?: string;
    departmentId?: string | number;
    academicSessionId?: string | number;
    page?: number;
    limit?: number;
    exportAll?: boolean;
  }): Promise<StudentDrilldownResponse> {
    const res = await api.get<StudentDrilldownResponse>('/analytics/students-drilldown', { params });
    return (res as any).data || res;
  },
};
