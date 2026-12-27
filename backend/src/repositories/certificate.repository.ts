import * as db from '../config/database';
import { ICertificate } from '../interfaces/db.interface';

const CERT_SELECT = `
  id,
  hall_ticket_number AS "hallTicketNumber",
  type,
  title,
  issuing_organization AS "issuingOrganization",
  issue_date AS "issueDate",
  certificate_url AS "certificateUrl",
  status,
  remarks,
  created_at::text AS "createdAt",
  updated_at::text AS "updatedAt"
`;

export const certificateRepository = {
  create: async (cert: ICertificate): Promise<number> => {
    const ht = cert.hallTicketNumber.toUpperCase().trim();
    const stuRes = await db.query<{ id: string }>(
      'SELECT id::text AS id FROM students WHERE UPPER(hall_ticket_number) = $1 LIMIT 1',
      [ht]
    );
    const studentId = stuRes.rows[0]?.id || null;

    const res = await db.run(
      `INSERT INTO certificates (student_id, hall_ticket_number, type, title, issuing_organization, issue_date, certificate_url, status, remarks)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      [
        studentId,
        ht,
        cert.type,
        cert.title,
        cert.issuingOrganization || '',
        cert.issueDate || '',
        cert.certificateUrl || '',
        cert.status ?? 'pending',
        cert.remarks ?? '',
      ]
    );
    return res.lastID!;
  },

  findById: async (id: number): Promise<ICertificate | undefined> => {
    return db.get<ICertificate>(`SELECT ${CERT_SELECT} FROM certificates WHERE id = ?`, [id]);
  },

  findByStudent: async (hallTicketNumber: string): Promise<ICertificate[]> => {
    return db.all<ICertificate>(
      `SELECT ${CERT_SELECT} FROM certificates WHERE UPPER(hall_ticket_number) = ? ORDER BY created_at DESC`,
      [hallTicketNumber.toUpperCase().trim()]
    );
  },

  findPending: async (): Promise<ICertificate[]> => {
    return db.all<ICertificate>(
      `SELECT ${CERT_SELECT} FROM certificates WHERE status = 'pending' ORDER BY created_at ASC`
    );
  },

  updateStatus: async (id: number, status: 'approved' | 'rejected', remarks: string): Promise<void> => {
    await db.run(
      'UPDATE certificates SET status = ?, remarks = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, remarks, id]
    );
  },
};
