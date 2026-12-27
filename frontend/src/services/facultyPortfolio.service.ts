import { api } from './api';

export const FACULTY_CERTIFICATE_CATEGORIES = [
  'Technical Certification',
  'Professional Certification',
  'Workshop',
  'Faculty Development Program (FDP)',
  'Seminar',
  'Conference',
  'Training',
  'Other',
] as const;

export const FACULTY_ACHIEVEMENT_CATEGORIES = [
  'Research Publications',
  'Patents',
  'Conference Presentations',
  'Awards and Recognitions',
  'Sports Achievements',
  'Technical Achievements',
  'Workshops and Training',
  'Other Professional Achievements',
] as const;

export type PortfolioStatus = 'pending' | 'approved' | 'rejected';

export interface FacultyCertificateItem {
  id: string;
  facultyId: number;
  userId: string;
  facultyCode?: string;
  facultyName?: string;
  facultyEmail?: string;
  facultyDesignation?: string;
  title: string;
  category: string;
  issuingOrganization: string;
  issueDate: string;
  expiryDate: string;
  description: string;
  fileName: string;
  fileMimeType: string;
  fileSize: number | null;
  storageProvider: 'cloudinary' | 'local';
  externalFileUrl: string;
  fileEndpoint: string;
  hasFile: boolean;
  status: PortfolioStatus;
  remarks: string;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FacultyAchievementItem {
  id: string;
  facultyId: number;
  userId: string;
  facultyCode?: string;
  facultyName?: string;
  facultyEmail?: string;
  facultyDesignation?: string;
  title: string;
  category: string;
  description: string;
  achievementDate: string;
  issuingOrganization: string;
  externalUrl: string;
  fileName: string;
  fileMimeType: string;
  fileSize: number | null;
  storageProvider: 'cloudinary' | 'local';
  externalFileUrl: string;
  fileEndpoint: string;
  hasFile: boolean;
  status: PortfolioStatus;
  remarks: string;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FacultySelfSummary {
  faculty: {
    facultyCode: string;
    name: string;
    designation: string;
  };
  totalCertificates: number;
  approvedCertificates: number;
  pendingCertificates: number;
  rejectedCertificates: number;
  totalAchievements: number;
  approvedAchievements: number;
  pendingAchievements: number;
  rejectedAchievements: number;
  unreadNotifications: number;
  recentCertificates: FacultyCertificateItem[];
  recentAchievements: FacultyAchievementItem[];
}

export interface FacultySelfNotification {
  id: string;
  title: string;
  message: string;
  category: string;
  isRead: boolean;
  createdAt: string;
}

export const facultyPortfolioService = {
  // ── Faculty Self-Service ────────────────────────────────────────────────
  getSelfSummary: async (): Promise<FacultySelfSummary> => {
    const res: any = await api.get('/faculty/self/summary');
    return res.data;
  },

  listSelfNotifications: async (): Promise<FacultySelfNotification[]> => {
    const res: any = await api.get('/faculty/self/notifications');
    return res.data || [];
  },

  markNotificationRead: async (id: string): Promise<void> => {
    await api.patch(`/faculty/self/notifications/${id}/read`);
  },

  listMyCertificates: async (params?: {
    search?: string;
    category?: string;
    status?: string;
  }): Promise<FacultyCertificateItem[]> => {
    const res: any = await api.get('/faculty/self/certificates', { params });
    return res.data || [];
  },

  createCertificate: async (formData: FormData): Promise<FacultyCertificateItem> => {
    const res: any = await api.post('/faculty/self/certificates', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  updateMyCertificate: async (id: string, formData: FormData): Promise<FacultyCertificateItem> => {
    const res: any = await api.put(`/faculty/self/certificates/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  deleteMyCertificate: async (id: string): Promise<void> => {
    await api.delete(`/faculty/self/certificates/${id}`);
  },

  listMyAchievements: async (params?: {
    search?: string;
    category?: string;
    status?: string;
  }): Promise<FacultyAchievementItem[]> => {
    const res: any = await api.get('/faculty/self/achievements', { params });
    return res.data || [];
  },

  createAchievement: async (formData: FormData): Promise<FacultyAchievementItem> => {
    const res: any = await api.post('/faculty/self/achievements', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  updateMyAchievement: async (id: string, formData: FormData): Promise<FacultyAchievementItem> => {
    const res: any = await api.put(`/faculty/self/achievements/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  deleteMyAchievement: async (id: string): Promise<void> => {
    await api.delete(`/faculty/self/achievements/${id}`);
  },

  // ── Admin / HOD Review ──────────────────────────────────────────────────
  adminListCertificates: async (params?: {
    status?: string;
    category?: string;
    search?: string;
  }): Promise<FacultyCertificateItem[]> => {
    const res: any = await api.get('/admin/faculty-portfolio/certificates', { params });
    return res.data || [];
  },

  adminReviewCertificate: async (
    id: string,
    payload: { status: 'approved' | 'rejected'; remarks: string }
  ): Promise<FacultyCertificateItem> => {
    const res: any = await api.patch(`/admin/faculty-portfolio/certificates/${id}`, payload);
    return res.data;
  },

  adminListAchievements: async (params?: {
    status?: string;
    category?: string;
    search?: string;
  }): Promise<FacultyAchievementItem[]> => {
    const res: any = await api.get('/admin/faculty-portfolio/achievements', { params });
    return res.data || [];
  },

  adminReviewAchievement: async (
    id: string,
    payload: { status: 'approved' | 'rejected'; remarks: string }
  ): Promise<FacultyAchievementItem> => {
    const res: any = await api.patch(`/admin/faculty-portfolio/achievements/${id}`, payload);
    return res.data;
  },

  // ── Authenticated File Fetch (for preview & download) ───────────────────
  fetchFileBlobUrl: async (item: {
    externalFileUrl?: string;
    fileEndpoint?: string;
    fileMimeType?: string;
  }): Promise<{ url: string; isObjectUrl: boolean; mimeType: string }> => {
    if (item.externalFileUrl) {
      return {
        url: item.externalFileUrl,
        isObjectUrl: false,
        mimeType: item.fileMimeType || 'application/octet-stream',
      };
    }
    if (!item.fileEndpoint) {
      throw new Error('No document attached.');
    }
    const blob: any = await api.get(item.fileEndpoint, { responseType: 'blob' });
    const mimeType = item.fileMimeType || blob.type || 'application/octet-stream';
    const typedBlob = new Blob([blob], { type: mimeType });
    const url = window.URL.createObjectURL(typedBlob);
    return { url, isObjectUrl: true, mimeType };
  },

  downloadFile: async (item: {
    externalFileUrl?: string;
    fileEndpoint?: string;
    fileMimeType?: string;
    fileName?: string;
  }): Promise<void> => {
    const fetched = await facultyPortfolioService.fetchFileBlobUrl(item);
    const link = document.createElement('a');
    link.href = fetched.url;
    link.setAttribute('download', item.fileName || 'document');
    if (!fetched.isObjectUrl) {
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    }
    document.body.appendChild(link);
    link.click();
    link.remove();
    if (fetched.isObjectUrl) {
      setTimeout(() => window.URL.revokeObjectURL(fetched.url), 1000);
    }
  },
};
