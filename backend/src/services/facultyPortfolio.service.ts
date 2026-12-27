import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { z } from 'zod';
import { getClient, query } from '../config/database';
import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary';
import { JwtPayload } from '../middleware/auth';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';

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

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const ALLOWED_EXTENSIONS: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const LOCAL_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/faculty_portfolio');

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const optionalHttpUrl = z
  .string()
  .trim()
  .optional()
  .default('')
  .refine((v) => {
    if (!v) return true;
    try {
      const parsed = new URL(v);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'External URL must be a valid http:// or https:// link.');

const certificateCreateSchema = z
  .object({
    title: z.string().trim().min(2, 'Certificate title is required.').max(255),
    category: z.enum(FACULTY_CERTIFICATE_CATEGORIES),
    issuingOrganization: z.string().trim().min(2, 'Issuing organization is required.').max(255),
    issueDate: z.string().trim().regex(dateRegex, 'Issue date must be in YYYY-MM-DD format.'),
    expiryDate: z
      .string()
      .trim()
      .optional()
      .default('')
      .refine((v) => v === '' || dateRegex.test(v), 'Expiry date must be in YYYY-MM-DD format.'),
    description: z.string().trim().max(2000).optional().default(''),
  })
  .refine(
    (d) => !d.expiryDate || d.expiryDate >= d.issueDate,
    { message: 'Expiry date cannot be earlier than the issue date.', path: ['expiryDate'] }
  );

const achievementCreateSchema = z.object({
  title: z.string().trim().min(2, 'Achievement title is required.').max(255),
  category: z.enum(FACULTY_ACHIEVEMENT_CATEGORIES),
  description: z.string().trim().max(3000).optional().default(''),
  achievementDate: z.string().trim().regex(dateRegex, 'Achievement date must be in YYYY-MM-DD format.'),
  issuingOrganization: z.string().trim().max(255).optional().default(''),
  externalUrl: optionalHttpUrl,
});

const reviewSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  remarks: z.string().trim().max(1000).optional().default(''),
});

interface AuthenticatedFacultyIdentity {
  facultyId: number;
  userId: number;
  facultyCode: string;
  name: string;
  email: string;
  designation: string;
}

interface StoredFileMeta {
  fileUrl: string;
  fileName: string;
  fileMimeType: string;
  fileSize: number;
  storageProvider: 'cloudinary' | 'local';
  storageKey: string;
}

function sanitizeOriginalName(name: string): string {
  return path.basename(name || 'document').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 180);
}

function validateUploadFile(file: Express.Multer.File, required: boolean): void {
  if (!file) {
    if (required) throw ApiError.badRequest('Please attach a valid PDF, JPG, JPEG, or PNG file.');
    return;
  }
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS[ext] || !ALLOWED_MIME_TYPES.has((file.mimetype || '').toLowerCase())) {
    throw ApiError.badRequest('Invalid file type. Only PDF, JPG, JPEG, and PNG files are allowed.');
  }
  if (!file.buffer || file.size === 0) {
    throw ApiError.badRequest('Uploaded file is empty.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw ApiError.badRequest('File size must be 5 MB or smaller.');
  }
}

async function storePortfolioFile(
  file: Express.Multer.File,
  kind: 'certificates' | 'achievements'
): Promise<StoredFileMeta> {
  const safeName = sanitizeOriginalName(file.originalname);
  const ext = path.extname(safeName).toLowerCase() || '.bin';
  const normalizedMime = file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype;

  if (isCloudinaryConfigured()) {
    const base64 = file.buffer.toString('base64');
    const dataUri = `data:${normalizedMime};base64,${base64}`;
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: `acanexa/faculty/${kind}`,
      resource_type: 'auto',
    });
    return {
      fileUrl: result.secure_url,
      fileName: safeName,
      fileMimeType: normalizedMime,
      fileSize: file.size,
      storageProvider: 'cloudinary',
      storageKey: result.public_id || '',
    };
  }

  // Secure local private disk storage (never publicly mounted; streamed through RBAC route)
  fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
  const randomKey = `${kind}_${Date.now()}_${crypto.randomBytes(12).toString('hex')}${ext}`;
  const dest = path.resolve(LOCAL_UPLOAD_DIR, randomKey);
  if (!dest.startsWith(LOCAL_UPLOAD_DIR + path.sep)) {
    throw ApiError.internal('Invalid storage path.');
  }
  fs.writeFileSync(dest, file.buffer);

  return {
    fileUrl: '', // Served via authenticated API endpoint
    fileName: safeName,
    fileMimeType: normalizedMime,
    fileSize: file.size,
    storageProvider: 'local',
    storageKey: randomKey,
  };
}

async function removeStoredFile(provider: string, storageKey: string): Promise<void> {
  if (!storageKey) return;
  try {
    if (provider === 'cloudinary' && isCloudinaryConfigured()) {
      await cloudinary.uploader.destroy(storageKey);
    } else if (provider === 'local') {
      const safeKey = path.basename(storageKey);
      const target = path.resolve(LOCAL_UPLOAD_DIR, safeKey);
      if (target.startsWith(LOCAL_UPLOAD_DIR + path.sep) && fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    }
  } catch (err) {
    logger.warn('Failed to remove old faculty portfolio file:', err);
  }
}

async function resolveAuthenticatedFaculty(user: JwtPayload): Promise<AuthenticatedFacultyIdentity> {
  if (user.role !== 'faculty') {
    throw ApiError.forbidden('Only authenticated faculty accounts can access Faculty Self-Service.');
  }
  const userIdNum = Number(user.id);
  if (!Number.isInteger(userIdNum) || userIdNum <= 0) {
    throw ApiError.unauthorized('Invalid faculty session.');
  }

  const res = await query<{
    faculty_id: number;
    user_id: string;
    facultyid: string;
    name: string;
    email: string;
    designation: string;
  }>(
    `SELECT
       f.id AS faculty_id,
       f.userid::text AS user_id,
       f.facultyid,
       f.name,
       f.email,
       COALESCE(f.designation, '') AS designation
     FROM faculty f
     WHERE f.userid = $1::bigint AND COALESCE(f.isactive, 1) = 1
     LIMIT 1`,
    [userIdNum]
  );

  if (res.rows.length === 0) {
    throw ApiError.forbidden('Your user account is not linked to an active faculty profile. Please contact the administrator.');
  }

  const row = res.rows[0];
  return {
    facultyId: Number(row.faculty_id),
    userId: Number(row.user_id),
    facultyCode: row.facultyid,
    name: row.name,
    email: row.email,
    designation: row.designation,
  };
}

const formatCertRow = (r: any, scope: 'faculty' | 'admin') => {
  const hasFile = Boolean(r.storage_key || r.file_url);
  const fileEndpoint = hasFile
    ? scope === 'admin'
      ? `/admin/faculty-portfolio/certificates/${r.id}/file`
      : `/faculty/self/certificates/${r.id}/file`
    : '';
  return {
    id: String(r.id),
    facultyId: Number(r.faculty_id),
    userId: String(r.user_id),
    facultyCode: r.faculty_code || undefined,
    facultyName: r.faculty_name || undefined,
    facultyEmail: r.faculty_email || undefined,
    facultyDesignation: r.faculty_designation || undefined,
    title: r.title,
    category: r.category,
    issuingOrganization: r.issuing_organization,
    issueDate: r.issue_date ? String(r.issue_date).slice(0, 10) : '',
    expiryDate: r.expiry_date ? String(r.expiry_date).slice(0, 10) : '',
    description: r.description || '',
    fileName: r.file_name || '',
    fileMimeType: r.file_mime_type || '',
    fileSize: r.file_size !== null ? Number(r.file_size) : null,
    storageProvider: r.storage_provider,
    externalFileUrl: r.storage_provider === 'cloudinary' ? r.file_url : '',
    fileEndpoint,
    hasFile,
    status: r.status as 'pending' | 'approved' | 'rejected',
    remarks: r.remarks || '',
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : null,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : '',
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : '',
  };
};

const formatAchRow = (r: any, scope: 'faculty' | 'admin') => {
  const hasFile = Boolean(r.storage_key || r.file_url);
  const fileEndpoint = hasFile
    ? scope === 'admin'
      ? `/admin/faculty-portfolio/achievements/${r.id}/file`
      : `/faculty/self/achievements/${r.id}/file`
    : '';
  return {
    id: String(r.id),
    facultyId: Number(r.faculty_id),
    userId: String(r.user_id),
    facultyCode: r.faculty_code || undefined,
    facultyName: r.faculty_name || undefined,
    facultyEmail: r.faculty_email || undefined,
    facultyDesignation: r.faculty_designation || undefined,
    title: r.title,
    category: r.category,
    description: r.description || '',
    achievementDate: r.achievement_date ? String(r.achievement_date).slice(0, 10) : '',
    issuingOrganization: r.issuing_organization || '',
    externalUrl: r.external_url || '',
    fileName: r.file_name || '',
    fileMimeType: r.file_mime_type || '',
    fileSize: r.file_size !== null ? Number(r.file_size) : null,
    storageProvider: r.storage_provider,
    externalFileUrl: r.storage_provider === 'cloudinary' ? r.file_url : '',
    fileEndpoint,
    hasFile,
    status: r.status as 'pending' | 'approved' | 'rejected',
    remarks: r.remarks || '',
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : null,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : '',
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : '',
  };
};

function parsePositiveId(raw: string, label: string): string {
  if (!/^\d+$/.test(String(raw || '').trim()) || Number(raw) <= 0) {
    throw ApiError.badRequest(`Invalid ${label} ID.`);
  }
  return String(raw).trim();
}

export const facultyPortfolioService = {
  // ── Dashboard Summary ───────────────────────────────────────────────────
  getSelfSummary: async (user: JwtPayload) => {
    const identity = await resolveAuthenticatedFaculty(user);

    const [certStats, achStats, recentCerts, recentAchs, unreadNotifs] = await Promise.all([
      query<{
        total: number;
        approved: number;
        pending: number;
        rejected: number;
      }>(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
           COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
           COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected
         FROM faculty_certificates
         WHERE faculty_id = $1::int`,
        [identity.facultyId]
      ),
      query<{
        total: number;
        approved: number;
        pending: number;
        rejected: number;
      }>(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
           COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
           COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected
         FROM faculty_achievements
         WHERE faculty_id = $1::int`,
        [identity.facultyId]
      ),
      query(
        `SELECT * FROM faculty_certificates
         WHERE faculty_id = $1::int
         ORDER BY created_at DESC LIMIT 5`,
        [identity.facultyId]
      ),
      query(
        `SELECT * FROM faculty_achievements
         WHERE faculty_id = $1::int
         ORDER BY created_at DESC LIMIT 5`,
        [identity.facultyId]
      ),
      query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM self_service_notifications
         WHERE recipient_user_id = $1::bigint AND is_read = FALSE`,
        [identity.userId]
      ),
    ]);

    const c = certStats.rows[0] || { total: 0, approved: 0, pending: 0, rejected: 0 };
    const a = achStats.rows[0] || { total: 0, approved: 0, pending: 0, rejected: 0 };

    return {
      faculty: {
        facultyCode: identity.facultyCode,
        name: identity.name,
        designation: identity.designation,
      },
      totalCertificates: c.total,
      approvedCertificates: c.approved,
      pendingCertificates: c.pending,
      rejectedCertificates: c.rejected,
      totalAchievements: a.total,
      approvedAchievements: a.approved,
      pendingAchievements: a.pending,
      rejectedAchievements: a.rejected,
      unreadNotifications: unreadNotifs.rows[0]?.count ?? 0,
      recentCertificates: recentCerts.rows.map((r) => formatCertRow(r, 'faculty')),
      recentAchievements: recentAchs.rows.map((r) => formatAchRow(r, 'faculty')),
    };
  },

  // ── Notifications (PostgreSQL self_service_notifications) ───────────────
  listSelfNotifications: async (user: JwtPayload) => {
    const identity = await resolveAuthenticatedFaculty(user);
    const res = await query(
      `SELECT id::text AS id, title, message, category, is_read AS "isRead", created_at::text AS "createdAt"
       FROM self_service_notifications
       WHERE recipient_user_id = $1::bigint
       ORDER BY created_at DESC
       LIMIT 30`,
      [identity.userId]
    );
    return res.rows;
  },

  markNotificationRead: async (user: JwtPayload, notifId: string) => {
    const identity = await resolveAuthenticatedFaculty(user);
    const id = parsePositiveId(notifId, 'notification');
    await query(
      `UPDATE self_service_notifications
       SET is_read = TRUE
       WHERE id = $1::bigint AND recipient_user_id = $2::bigint`,
      [id, identity.userId]
    );
    return { id, isRead: true };
  },

  // ── Faculty Certificates (Self-Service) ─────────────────────────────────
  listMyCertificates: async (
    user: JwtPayload,
    filters: { search?: string; category?: string; status?: string }
  ) => {
    const identity = await resolveAuthenticatedFaculty(user);
    const conditions: string[] = ['fc.faculty_id = $1::int'];
    const params: any[] = [identity.facultyId];
    let idx = 2;

    if (filters.category?.trim()) {
      conditions.push(`fc.category = $${idx++}`);
      params.push(filters.category.trim());
    }
    if (filters.status?.trim() && ['pending', 'approved', 'rejected'].includes(filters.status.trim().toLowerCase())) {
      conditions.push(`fc.status = $${idx++}`);
      params.push(filters.status.trim().toLowerCase());
    }
    if (filters.search?.trim()) {
      conditions.push(`(fc.title ILIKE $${idx} OR fc.issuing_organization ILIKE $${idx} OR fc.description ILIKE $${idx})`);
      params.push(`%${filters.search.trim()}%`);
      idx++;
    }

    const res = await query(
      `SELECT fc.* FROM faculty_certificates fc
       WHERE ${conditions.join(' AND ')}
       ORDER BY fc.created_at DESC`,
      params
    );
    return res.rows.map((r) => formatCertRow(r, 'faculty'));
  },

  createCertificate: async (
    user: JwtPayload,
    rawBody: unknown,
    file?: Express.Multer.File
  ) => {
    const identity = await resolveAuthenticatedFaculty(user);
    const parsed = certificateCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw ApiError.badRequest(
        parsed.error.issues.map((i) => i.message).join(' ')
      );
    }
    validateUploadFile(file as Express.Multer.File, true);
    const stored = await storePortfolioFile(file!, 'certificates');
    const d = parsed.data;

    const client = await getClient();
    try {
      await client.query('BEGIN');
      const ins = await client.query(
        `INSERT INTO faculty_certificates (
          faculty_id, user_id, title, category, issuing_organization,
          issue_date, expiry_date, description,
          file_url, file_name, file_mime_type, file_size,
          storage_provider, storage_key, status
        ) VALUES (
          $1::int, $2::bigint, $3, $4, $5,
          $6::date, NULLIF($7, '')::date, $8,
          $9, $10, $11, $12::int,
          $13, $14, 'pending'
        ) RETURNING *`,
        [
          identity.facultyId,
          identity.userId,
          d.title,
          d.category,
          d.issuingOrganization,
          d.issueDate,
          d.expiryDate || '',
          d.description || '',
          stored.fileUrl,
          stored.fileName,
          stored.fileMimeType,
          stored.fileSize,
          stored.storageProvider,
          stored.storageKey,
        ]
      );
      await client.query(
        `INSERT INTO self_service_notifications (recipient_role, title, message, category)
         VALUES ('admin', $1, $2, 'FACULTY_CERTIFICATE')`,
        [
          'New Faculty Certificate Submission',
          `${identity.name} (${identity.facultyCode}) submitted certificate "${d.title}" for verification.`,
        ]
      );
      await client.query('COMMIT');
      return formatCertRow(ins.rows[0], 'faculty');
    } catch (err) {
      await client.query('ROLLBACK');
      await removeStoredFile(stored.storageProvider, stored.storageKey);
      throw err;
    } finally {
      client.release();
    }
  },

  updateMyCertificate: async (
    user: JwtPayload,
    certIdRaw: string,
    rawBody: unknown,
    file?: Express.Multer.File
  ) => {
    const identity = await resolveAuthenticatedFaculty(user);
    const certId = parsePositiveId(certIdRaw, 'certificate');
    const parsed = certificateCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw ApiError.badRequest(parsed.error.issues.map((i) => i.message).join(' '));
    }

    const existingRes = await query(
      'SELECT * FROM faculty_certificates WHERE id = $1::bigint AND faculty_id = $2::int',
      [certId, identity.facultyId]
    );
    if (existingRes.rows.length === 0) {
      throw ApiError.notFound('Certificate not found.');
    }
    const existing = existingRes.rows[0];
    if (existing.status === 'approved') {
      throw ApiError.forbidden('Approved certificates cannot be edited. Please contact Admin/HOD.');
    }

    let stored: StoredFileMeta | null = null;
    if (file) {
      validateUploadFile(file, false);
      stored = await storePortfolioFile(file, 'certificates');
    }
    const d = parsed.data;
    const nextStatus = existing.status === 'rejected' ? 'pending' : existing.status;
    const nextRemarks = existing.status === 'rejected' ? '' : existing.remarks;

    try {
      const upd = await query(
        `UPDATE faculty_certificates SET
          title = $1,
          category = $2,
          issuing_organization = $3,
          issue_date = $4::date,
          expiry_date = NULLIF($5, '')::date,
          description = $6,
          file_url = COALESCE($7, file_url),
          file_name = COALESCE($8, file_name),
          file_mime_type = COALESCE($9, file_mime_type),
          file_size = COALESCE($10::int, file_size),
          storage_provider = COALESCE($11, storage_provider),
          storage_key = COALESCE($12, storage_key),
          status = $13,
          remarks = $14,
          updated_at = CURRENT_TIMESTAMP
         WHERE id = $15::bigint AND faculty_id = $16::int
         RETURNING *`,
        [
          d.title,
          d.category,
          d.issuingOrganization,
          d.issueDate,
          d.expiryDate || '',
          d.description || '',
          stored ? stored.fileUrl : null,
          stored ? stored.fileName : null,
          stored ? stored.fileMimeType : null,
          stored ? stored.fileSize : null,
          stored ? stored.storageProvider : null,
          stored ? stored.storageKey : null,
          nextStatus,
          nextRemarks,
          certId,
          identity.facultyId,
        ]
      );

      if (stored && existing.storage_key) {
        await removeStoredFile(existing.storage_provider, existing.storage_key);
      }
      return formatCertRow(upd.rows[0], 'faculty');
    } catch (err) {
      if (stored) await removeStoredFile(stored.storageProvider, stored.storageKey);
      throw err;
    }
  },

  deleteMyCertificate: async (user: JwtPayload, certIdRaw: string) => {
    const identity = await resolveAuthenticatedFaculty(user);
    const certId = parsePositiveId(certIdRaw, 'certificate');
    const existingRes = await query(
      'SELECT * FROM faculty_certificates WHERE id = $1::bigint AND faculty_id = $2::int',
      [certId, identity.facultyId]
    );
    if (existingRes.rows.length === 0) {
      throw ApiError.notFound('Certificate not found.');
    }
    const existing = existingRes.rows[0];
    if (existing.status === 'approved') {
      throw ApiError.forbidden('Approved certificates cannot be deleted. Please contact Admin/HOD.');
    }

    await query(
      'DELETE FROM faculty_certificates WHERE id = $1::bigint AND faculty_id = $2::int',
      [certId, identity.facultyId]
    );
    if (existing.storage_key) {
      await removeStoredFile(existing.storage_provider, existing.storage_key);
    }
    return { id: certId, deleted: true };
  },

  // ── Faculty Achievements (Self-Service) ─────────────────────────────────
  listMyAchievements: async (
    user: JwtPayload,
    filters: { search?: string; category?: string; status?: string }
  ) => {
    const identity = await resolveAuthenticatedFaculty(user);
    const conditions: string[] = ['fa.faculty_id = $1::int'];
    const params: any[] = [identity.facultyId];
    let idx = 2;

    if (filters.category?.trim()) {
      conditions.push(`fa.category = $${idx++}`);
      params.push(filters.category.trim());
    }
    if (filters.status?.trim() && ['pending', 'approved', 'rejected'].includes(filters.status.trim().toLowerCase())) {
      conditions.push(`fa.status = $${idx++}`);
      params.push(filters.status.trim().toLowerCase());
    }
    if (filters.search?.trim()) {
      conditions.push(`(fa.title ILIKE $${idx} OR fa.issuing_organization ILIKE $${idx} OR fa.description ILIKE $${idx})`);
      params.push(`%${filters.search.trim()}%`);
      idx++;
    }

    const res = await query(
      `SELECT fa.* FROM faculty_achievements fa
       WHERE ${conditions.join(' AND ')}
       ORDER BY fa.created_at DESC`,
      params
    );
    return res.rows.map((r) => formatAchRow(r, 'faculty'));
  },

  createAchievement: async (
    user: JwtPayload,
    rawBody: unknown,
    file?: Express.Multer.File
  ) => {
    const identity = await resolveAuthenticatedFaculty(user);
    const parsed = achievementCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw ApiError.badRequest(parsed.error.issues.map((i) => i.message).join(' '));
    }

    let stored: StoredFileMeta | null = null;
    if (file) {
      validateUploadFile(file, false);
      stored = await storePortfolioFile(file, 'achievements');
    }
    const d = parsed.data;

    const client = await getClient();
    try {
      await client.query('BEGIN');
      const ins = await client.query(
        `INSERT INTO faculty_achievements (
          faculty_id, user_id, title, category, description,
          achievement_date, issuing_organization, external_url,
          file_url, file_name, file_mime_type, file_size,
          storage_provider, storage_key, status
        ) VALUES (
          $1::int, $2::bigint, $3, $4, $5,
          $6::date, $7, $8,
          $9, $10, $11, $12::int,
          $13, $14, 'pending'
        ) RETURNING *`,
        [
          identity.facultyId,
          identity.userId,
          d.title,
          d.category,
          d.description || '',
          d.achievementDate,
          d.issuingOrganization || '',
          d.externalUrl || '',
          stored ? stored.fileUrl : '',
          stored ? stored.fileName : '',
          stored ? stored.fileMimeType : '',
          stored ? stored.fileSize : null,
          stored ? stored.storageProvider : 'local',
          stored ? stored.storageKey : '',
        ]
      );
      await client.query(
        `INSERT INTO self_service_notifications (recipient_role, title, message, category)
         VALUES ('admin', $1, $2, 'FACULTY_ACHIEVEMENT')`,
        [
          'New Faculty Achievement Submission',
          `${identity.name} (${identity.facultyCode}) submitted achievement "${d.title}" for verification.`,
        ]
      );
      await client.query('COMMIT');
      return formatAchRow(ins.rows[0], 'faculty');
    } catch (err) {
      await client.query('ROLLBACK');
      if (stored) await removeStoredFile(stored.storageProvider, stored.storageKey);
      throw err;
    } finally {
      client.release();
    }
  },

  updateMyAchievement: async (
    user: JwtPayload,
    achIdRaw: string,
    rawBody: unknown,
    file?: Express.Multer.File
  ) => {
    const identity = await resolveAuthenticatedFaculty(user);
    const achId = parsePositiveId(achIdRaw, 'achievement');
    const parsed = achievementCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw ApiError.badRequest(parsed.error.issues.map((i) => i.message).join(' '));
    }

    const existingRes = await query(
      'SELECT * FROM faculty_achievements WHERE id = $1::bigint AND faculty_id = $2::int',
      [achId, identity.facultyId]
    );
    if (existingRes.rows.length === 0) {
      throw ApiError.notFound('Achievement not found.');
    }
    const existing = existingRes.rows[0];
    if (existing.status === 'approved') {
      throw ApiError.forbidden('Approved achievements cannot be edited. Please contact Admin/HOD.');
    }

    let stored: StoredFileMeta | null = null;
    if (file) {
      validateUploadFile(file, false);
      stored = await storePortfolioFile(file, 'achievements');
    }
    const d = parsed.data;
    const nextStatus = existing.status === 'rejected' ? 'pending' : existing.status;
    const nextRemarks = existing.status === 'rejected' ? '' : existing.remarks;

    try {
      const upd = await query(
        `UPDATE faculty_achievements SET
          title = $1,
          category = $2,
          description = $3,
          achievement_date = $4::date,
          issuing_organization = $5,
          external_url = $6,
          file_url = COALESCE($7, file_url),
          file_name = COALESCE($8, file_name),
          file_mime_type = COALESCE($9, file_mime_type),
          file_size = COALESCE($10::int, file_size),
          storage_provider = COALESCE($11, storage_provider),
          storage_key = COALESCE($12, storage_key),
          status = $13,
          remarks = $14,
          updated_at = CURRENT_TIMESTAMP
         WHERE id = $15::bigint AND faculty_id = $16::int
         RETURNING *`,
        [
          d.title,
          d.category,
          d.description || '',
          d.achievementDate,
          d.issuingOrganization || '',
          d.externalUrl || '',
          stored ? stored.fileUrl : null,
          stored ? stored.fileName : null,
          stored ? stored.fileMimeType : null,
          stored ? stored.fileSize : null,
          stored ? stored.storageProvider : null,
          stored ? stored.storageKey : null,
          nextStatus,
          nextRemarks,
          achId,
          identity.facultyId,
        ]
      );
      if (stored && existing.storage_key) {
        await removeStoredFile(existing.storage_provider, existing.storage_key);
      }
      return formatAchRow(upd.rows[0], 'faculty');
    } catch (err) {
      if (stored) await removeStoredFile(stored.storageProvider, stored.storageKey);
      throw err;
    }
  },

  deleteMyAchievement: async (user: JwtPayload, achIdRaw: string) => {
    const identity = await resolveAuthenticatedFaculty(user);
    const achId = parsePositiveId(achIdRaw, 'achievement');
    const existingRes = await query(
      'SELECT * FROM faculty_achievements WHERE id = $1::bigint AND faculty_id = $2::int',
      [achId, identity.facultyId]
    );
    if (existingRes.rows.length === 0) {
      throw ApiError.notFound('Achievement not found.');
    }
    const existing = existingRes.rows[0];
    if (existing.status === 'approved') {
      throw ApiError.forbidden('Approved achievements cannot be deleted. Please contact Admin/HOD.');
    }

    await query(
      'DELETE FROM faculty_achievements WHERE id = $1::bigint AND faculty_id = $2::int',
      [achId, identity.facultyId]
    );
    if (existing.storage_key) {
      await removeStoredFile(existing.storage_provider, existing.storage_key);
    }
    return { id: achId, deleted: true };
  },

  // ── Admin/HOD Review Workflow ───────────────────────────────────────────
  adminListCertificates: async (filters: {
    status?: string;
    category?: string;
    search?: string;
  }) => {
    const conditions: string[] = ['1=1'];
    const params: any[] = [];
    let idx = 1;

    if (filters.status && ['pending', 'approved', 'rejected'].includes(filters.status.toLowerCase())) {
      conditions.push(`fc.status = $${idx++}`);
      params.push(filters.status.toLowerCase());
    }
    if (filters.category?.trim()) {
      conditions.push(`fc.category = $${idx++}`);
      params.push(filters.category.trim());
    }
    if (filters.search?.trim()) {
      conditions.push(`(fc.title ILIKE $${idx} OR fc.issuing_organization ILIKE $${idx} OR f.name ILIKE $${idx} OR f.facultyid ILIKE $${idx})`);
      params.push(`%${filters.search.trim()}%`);
      idx++;
    }

    const res = await query(
      `SELECT fc.*, f.facultyid AS faculty_code, f.name AS faculty_name, f.email AS faculty_email, f.designation AS faculty_designation
       FROM faculty_certificates fc
       JOIN faculty f ON f.id = fc.faculty_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY CASE fc.status WHEN 'pending' THEN 0 WHEN 'rejected' THEN 1 ELSE 2 END, fc.created_at DESC`,
      params
    );
    return res.rows.map((r) => formatCertRow(r, 'admin'));
  },

  adminReviewCertificate: async (
    adminUser: JwtPayload,
    certIdRaw: string,
    rawBody: unknown
  ) => {
    if (adminUser.role !== 'admin') {
      throw ApiError.forbidden('Only Admin/HOD can review faculty certificates.');
    }
    const certId = parsePositiveId(certIdRaw, 'certificate');
    const parsed = reviewSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw ApiError.badRequest(parsed.error.issues.map((i) => i.message).join(' '));
    }

    const client = await getClient();
    try {
      await client.query('BEGIN');
      const cur = await client.query(
        `SELECT fc.*, f.facultyid AS faculty_code, f.name AS faculty_name, f.email AS faculty_email, f.designation AS faculty_designation
         FROM faculty_certificates fc
         JOIN faculty f ON f.id = fc.faculty_id
         WHERE fc.id = $1::bigint
         FOR UPDATE OF fc`,
        [certId]
      );
      if (cur.rows.length === 0) throw ApiError.notFound('Faculty certificate not found.');

      const reviewerId = /^\d+$/.test(String(adminUser.id)) ? String(adminUser.id) : null;
      const upd = await client.query(
        `UPDATE faculty_certificates
         SET status = $1, remarks = $2, reviewed_by_user_id = $3::bigint, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE id = $4::bigint
         RETURNING *`,
        [parsed.data.status, parsed.data.remarks || '', reviewerId, certId]
      );

      const titleText = parsed.data.status === 'approved' ? 'Certificate Approved' : 'Certificate Rejected';
      const remarkSuffix = parsed.data.remarks ? ` Remarks: ${parsed.data.remarks}` : '';
      await client.query(
        `INSERT INTO self_service_notifications (recipient_role, recipient_user_id, title, message, category)
         VALUES ('faculty', $1::bigint, $2, $3, 'FACULTY_CERTIFICATE')`,
        [
          cur.rows[0].user_id,
          titleText,
          `Your certificate "${cur.rows[0].title}" has been ${parsed.data.status} by Admin/HOD.${remarkSuffix}`,
        ]
      );

      await client.query('COMMIT');
      return formatCertRow(
        {
          ...upd.rows[0],
          faculty_code: cur.rows[0].faculty_code,
          faculty_name: cur.rows[0].faculty_name,
          faculty_email: cur.rows[0].faculty_email,
          faculty_designation: cur.rows[0].faculty_designation,
        },
        'admin'
      );
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  adminListAchievements: async (filters: {
    status?: string;
    category?: string;
    search?: string;
  }) => {
    const conditions: string[] = ['1=1'];
    const params: any[] = [];
    let idx = 1;

    if (filters.status && ['pending', 'approved', 'rejected'].includes(filters.status.toLowerCase())) {
      conditions.push(`fa.status = $${idx++}`);
      params.push(filters.status.toLowerCase());
    }
    if (filters.category?.trim()) {
      conditions.push(`fa.category = $${idx++}`);
      params.push(filters.category.trim());
    }
    if (filters.search?.trim()) {
      conditions.push(`(fa.title ILIKE $${idx} OR fa.issuing_organization ILIKE $${idx} OR f.name ILIKE $${idx} OR f.facultyid ILIKE $${idx})`);
      params.push(`%${filters.search.trim()}%`);
      idx++;
    }

    const res = await query(
      `SELECT fa.*, f.facultyid AS faculty_code, f.name AS faculty_name, f.email AS faculty_email, f.designation AS faculty_designation
       FROM faculty_achievements fa
       JOIN faculty f ON f.id = fa.faculty_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY CASE fa.status WHEN 'pending' THEN 0 WHEN 'rejected' THEN 1 ELSE 2 END, fa.created_at DESC`,
      params
    );
    return res.rows.map((r) => formatAchRow(r, 'admin'));
  },

  adminReviewAchievement: async (
    adminUser: JwtPayload,
    achIdRaw: string,
    rawBody: unknown
  ) => {
    if (adminUser.role !== 'admin') {
      throw ApiError.forbidden('Only Admin/HOD can review faculty achievements.');
    }
    const achId = parsePositiveId(achIdRaw, 'achievement');
    const parsed = reviewSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw ApiError.badRequest(parsed.error.issues.map((i) => i.message).join(' '));
    }

    const client = await getClient();
    try {
      await client.query('BEGIN');
      const cur = await client.query(
        `SELECT fa.*, f.facultyid AS faculty_code, f.name AS faculty_name, f.email AS faculty_email, f.designation AS faculty_designation
         FROM faculty_achievements fa
         JOIN faculty f ON f.id = fa.faculty_id
         WHERE fa.id = $1::bigint
         FOR UPDATE OF fa`,
        [achId]
      );
      if (cur.rows.length === 0) throw ApiError.notFound('Faculty achievement not found.');

      const reviewerId = /^\d+$/.test(String(adminUser.id)) ? String(adminUser.id) : null;
      const upd = await client.query(
        `UPDATE faculty_achievements
         SET status = $1, remarks = $2, reviewed_by_user_id = $3::bigint, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE id = $4::bigint
         RETURNING *`,
        [parsed.data.status, parsed.data.remarks || '', reviewerId, achId]
      );

      const titleText = parsed.data.status === 'approved' ? 'Achievement Approved' : 'Achievement Rejected';
      const remarkSuffix = parsed.data.remarks ? ` Remarks: ${parsed.data.remarks}` : '';
      await client.query(
        `INSERT INTO self_service_notifications (recipient_role, recipient_user_id, title, message, category)
         VALUES ('faculty', $1::bigint, $2, $3, 'FACULTY_ACHIEVEMENT')`,
        [
          cur.rows[0].user_id,
          titleText,
          `Your achievement "${cur.rows[0].title}" has been ${parsed.data.status} by Admin/HOD.${remarkSuffix}`,
        ]
      );

      await client.query('COMMIT');
      return formatAchRow(
        {
          ...upd.rows[0],
          faculty_code: cur.rows[0].faculty_code,
          faculty_name: cur.rows[0].faculty_name,
          faculty_email: cur.rows[0].faculty_email,
          faculty_designation: cur.rows[0].faculty_designation,
        },
        'admin'
      );
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  // ── RBAC-Protected File Access ──────────────────────────────────────────
  resolveFileForAccess: async (
    user: JwtPayload,
    kind: 'certificates' | 'achievements',
    idRaw: string,
    isAdminScope: boolean
  ): Promise<{
    provider: 'cloudinary' | 'local';
    url?: string;
    absolutePath?: string;
    fileName: string;
    mimeType: string;
  }> => {
    const id = parsePositiveId(idRaw, kind === 'certificates' ? 'certificate' : 'achievement');
    const table = kind === 'certificates' ? 'faculty_certificates' : 'faculty_achievements';

    let row: any;
    if (isAdminScope) {
      if (user.role !== 'admin') throw ApiError.forbidden();
      const res = await query(`SELECT * FROM ${table} WHERE id = $1::bigint`, [id]);
      row = res.rows[0];
    } else {
      const identity = await resolveAuthenticatedFaculty(user);
      const res = await query(
        `SELECT * FROM ${table} WHERE id = $1::bigint AND faculty_id = $2::int`,
        [id, identity.facultyId]
      );
      row = res.rows[0];
    }

    if (!row) {
      throw ApiError.notFound('File not found.');
    }

    if (row.storage_provider === 'cloudinary' && row.file_url) {
      return {
        provider: 'cloudinary',
        url: row.file_url,
        fileName: row.file_name || 'document',
        mimeType: row.file_mime_type || 'application/octet-stream',
      };
    }

    if (!row.storage_key) {
      throw ApiError.notFound('No file attached to this submission.');
    }

    const safeKey = path.basename(row.storage_key);
    const absPath = path.resolve(LOCAL_UPLOAD_DIR, safeKey);
    if (!absPath.startsWith(LOCAL_UPLOAD_DIR + path.sep) || !fs.existsSync(absPath)) {
      throw ApiError.notFound('Stored file could not be located on disk.');
    }

    return {
      provider: 'local',
      absolutePath: absPath,
      fileName: sanitizeOriginalName(row.file_name || safeKey),
      mimeType: row.file_mime_type || 'application/octet-stream',
    };
  },
};
