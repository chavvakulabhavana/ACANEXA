import * as db from '../config/database';
import { IAchievement } from '../interfaces/db.interface';

const ACH_SELECT = `
  id,
  hall_ticket_number AS "hallTicketNumber",
  category,
  title,
  description,
  date,
  document_url AS "documentUrl",
  status,
  remarks,
  created_at::text AS "createdAt",
  updated_at::text AS "updatedAt"
`;

export const achievementRepository = {
  create: async (ach: IAchievement): Promise<number> => {
    const ht = ach.hallTicketNumber.toUpperCase().trim();
    const stuRes = await db.query<{ id: string }>(
      'SELECT id::text AS id FROM students WHERE UPPER(hall_ticket_number) = $1 LIMIT 1',
      [ht]
    );
    const studentId = stuRes.rows[0]?.id || null;

    const res = await db.run(
      `INSERT INTO achievements (student_id, hall_ticket_number, category, title, description, date, document_url, status, remarks)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      [
        studentId,
        ht,
        ach.category,
        ach.title,
        ach.description ?? '',
        ach.date || '',
        ach.documentUrl || '',
        ach.status ?? 'pending',
        ach.remarks ?? '',
      ]
    );
    return res.lastID!;
  },

  findById: async (id: number): Promise<IAchievement | undefined> => {
    return db.get<IAchievement>(`SELECT ${ACH_SELECT} FROM achievements WHERE id = ?`, [id]);
  },

  findByStudent: async (hallTicketNumber: string): Promise<IAchievement[]> => {
    return db.all<IAchievement>(
      `SELECT ${ACH_SELECT} FROM achievements WHERE UPPER(hall_ticket_number) = ? ORDER BY created_at DESC`,
      [hallTicketNumber.toUpperCase().trim()]
    );
  },

  findPending: async (): Promise<IAchievement[]> => {
    return db.all<IAchievement>(
      `SELECT ${ACH_SELECT} FROM achievements WHERE status = 'pending' ORDER BY created_at ASC`
    );
  },

  updateStatus: async (id: number, status: 'approved' | 'rejected', remarks: string): Promise<void> => {
    await db.run(
      'UPDATE achievements SET status = ?, remarks = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, remarks, id]
    );
  },
};
