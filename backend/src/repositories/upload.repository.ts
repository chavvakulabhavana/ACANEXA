import * as db from '../config/database';
import { IUploadHistory } from '../interfaces/db.interface';

export const uploadRepository = {
  logUpload: async (upload: {
    uploadedBy: number;
    fileName: string;
    semester?: string;
    year?: string;
    recordsImported?: number;
    status?: string;
  }): Promise<number> => {
    const res = await db.run(
      `INSERT INTO upload_history (uploadedby, filename, semester, year, recordsimported, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        upload.uploadedBy,
        upload.fileName,
        upload.semester || '',
        upload.year || '',
        upload.recordsImported ?? 0,
        upload.status ?? 'Success',
      ]
    );
    return res.lastID!;
  },

  getHistory: async (): Promise<IUploadHistory[]> => {
    return db.all<IUploadHistory>(`
      SELECT 
        uh.id,
        uh.uploadedby AS "uploadedBy",
        uh.filename AS "fileName",
        uh.semester,
        uh.year,
        uh.recordsimported AS "recordsImported",
        uh.status,
        uh.uploadedat AS "uploadedAt",
        u.username AS "uploadedByName"
      FROM upload_history uh
      JOIN users u ON uh.uploadedby = u.id
      ORDER BY uh.uploadedat DESC
    `);
  },
};
