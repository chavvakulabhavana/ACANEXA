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

export interface DrilldownStudent {
  id: string;
  hallTicketNumber: string;
  fullName: string;
  email?: string;
  phoneNumber?: string;
  yearNumber: number;
  yearName: string;
  currentSemester?: string;
  departmentCode: string;
  departmentName: string;
  backlogCount: number;
  failedSubjects: Array<{ subjectCode: string; subjectName: string; grade: string; status: string }>;
  sgpa: number | null;
  cgpa: number | null;
  overallResult: string;
}

export interface StudentDrilldownResponse {
  filter: {
    year: number | string;
    metric: 'backlog' | 'grade';
    value: string;
  };
  totalCount: number;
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
   * Get Year-Wise Analytics for separate Year 1, 2, 3, 4 bar graphs
   */
  async getYearWise(departmentId?: string | number): Promise<YearWiseAnalyticsItem[]> {
    const params = departmentId ? { departmentId } : {};
    const res = await api.get<YearWiseAnalyticsItem[]>('/analytics/year-wise', { params });
    return (res as any).data || res;
  },

  /**
   * Get students for a clicked bar in the analytics graph
   */
  async getStudentsDrilldown(params: {
    year?: string | number;
    metric: 'backlog' | 'grade';
    value: string;
    search?: string;
  }): Promise<StudentDrilldownResponse> {
    const res = await api.get<StudentDrilldownResponse>('/analytics/students-drilldown', { params });
    return (res as any).data || res;
  },
};
