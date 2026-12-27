import { api } from './api';
import type { StudentProfileData } from './students.service';

export interface ProfileCompletionInfo {
  percentage: number;
  completedCount: number;
  totalCount: number;
  missingFields: string[];
}

export interface CorrectionFieldOption {
  value: string;
  label: string;
}

export interface SelfServiceProfileResponse {
  profile: StudentProfileData;
  completion: ProfileCompletionInfo;
  correctionFields: CorrectionFieldOption[];
}

export interface SelfServiceDashboardResponse {
  student: {
    id: string;
    name: string;
    hallTicketNumber: string;
    photoUrl: string | null;
    departmentName: string | null;
    branch: string | null;
    programName: string | null;
    batchName: string | null;
    sectionName: string | null;
    currentSemesterName: string | null;
    profileUpdatedAt: string | null;
  };
  completion: ProfileCompletionInfo;
  metrics: {
    attendancePercentage: number | null;
    attendancePresent: number;
    attendanceTotal: number;
    currentCgpa: number | null;
    latestSgpa: number | null;
    totalCreditsEarned: number | null;
    activeBacklogs: number | null;
    totalSubjectsRecorded: number;
    pendingCorrectionRequests: number;
  };
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    category: string;
    isRead: boolean;
    createdAt: string;
  }>;
}

export interface EditableProfilePayload {
  email?: string;
  phoneNumber?: string;
  fatherName?: string;
  motherName?: string;
  parentPhone?: string;
  address?: string;
  emergencyContact?: string;
  bloodGroup?: string;
  nationality?: string;
}

export interface CorrectionRequestItem {
  id: string;
  studentId?: string;
  hallTicketNumber?: string;
  studentName?: string;
  fieldName: string;
  fieldLabel: string;
  currentValue: string | null;
  requestedValue: string;
  reason: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedByName: string | null;
  reviewerNotes: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface ProfileAuditLogItem {
  id: string;
  changedByRole: string;
  changedByName: string | null;
  changeSource: string;
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
  correctionRequestId: string | null;
  createdAt: string;
}

export const studentSelfService = {
  getDashboard: async (): Promise<SelfServiceDashboardResponse> => {
    const res: any = await api.get('/student/self/dashboard');
    return res.data;
  },

  getProfile: async (): Promise<SelfServiceProfileResponse> => {
    const res: any = await api.get('/student/self/profile');
    return res.data;
  },

  updateProfile: async (payload: EditableProfilePayload): Promise<SelfServiceProfileResponse & { updatedFieldsCount: number }> => {
    const res: any = await api.put('/student/self/profile', payload);
    return res.data;
  },

  uploadPhoto: async (file: File): Promise<{ photoUrl: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    const res: any = await api.post('/student/self/photo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  getCorrectionRequests: async (): Promise<CorrectionRequestItem[]> => {
    const res: any = await api.get('/student/self/correction-requests');
    return res.data || [];
  },

  submitCorrectionRequest: async (payload: {
    fieldName: string;
    requestedValue: string;
    reason: string;
  }): Promise<CorrectionRequestItem> => {
    const res: any = await api.post('/student/self/correction-requests', payload);
    return res.data;
  },

  getAuditLogs: async (): Promise<ProfileAuditLogItem[]> => {
    const res: any = await api.get('/student/self/audit-logs');
    return res.data || [];
  },

  // Admin endpoints
  adminGetCorrectionRequests: async (status?: string): Promise<CorrectionRequestItem[]> => {
    const res: any = await api.get('/admin/correction-requests', {
      params: status ? { status } : undefined,
    });
    return res.data || [];
  },

  adminReviewCorrectionRequest: async (
    id: string,
    decision: 'APPROVED' | 'REJECTED',
    reviewerNotes?: string
  ): Promise<CorrectionRequestItem> => {
    const res: any = await api.patch(`/admin/correction-requests/${id}`, {
      decision,
      reviewerNotes,
    });
    return res.data;
  },
};
