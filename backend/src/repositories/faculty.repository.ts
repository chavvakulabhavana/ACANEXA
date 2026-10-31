import * as db from '../config/database';
import { IFaculty, IFacultyAssignment } from '../interfaces/db.interface';

const mapFacultyRow = (row: any): IFaculty | undefined => {
  if (!row) return undefined;
  return {
    id: Number(row.id),
    userId: Number(row.userid ?? row.userId),
    facultyId: row.facultyid ?? row.facultyId,
    name: row.name,
    email: row.email,
    phone: row.phone ?? '',
    designation: row.designation ?? '',
    qualification: row.qualification ?? '',
    isActive: row.isactive !== undefined ? (Number(row.isactive) === 1 ? 1 : 0) : (row.isActive ?? 1),
    createdAt: row.createdat ?? row.createdAt,
    updatedAt: row.updatedat ?? row.updatedAt,
  };
};

export const facultyRepository = {
  findById: async (id: number): Promise<IFaculty | undefined> => {
    const row = await db.get<any>('SELECT * FROM faculty WHERE id = ? AND isactive = 1', [id]);
    return mapFacultyRow(row);
  },

  findByFacultyId: async (facultyId: string): Promise<IFaculty | undefined> => {
    const row = await db.get<any>(
      'SELECT * FROM faculty WHERE UPPER(facultyid) = UPPER(?) AND isactive = 1',
      [facultyId.trim()]
    );
    return mapFacultyRow(row);
  },

  findByUserId: async (userId: number): Promise<IFaculty | undefined> => {
    const row = await db.get<any>('SELECT * FROM faculty WHERE userid = ? AND isactive = 1', [userId]);
    return mapFacultyRow(row);
  },

  create: async (faculty: IFaculty): Promise<number> => {
    const res = await db.run(
      `INSERT INTO faculty (
        userid, facultyid, name, email, phone, designation, qualification, isactive
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        faculty.userId,
        faculty.facultyId.trim(),
        faculty.name,
        faculty.email.toLowerCase().trim(),
        faculty.phone ?? '',
        faculty.designation ?? '',
        faculty.qualification ?? '',
        faculty.isActive ?? 1,
      ]
    );
    return res.lastID!;
  },

  update: async (id: number, faculty: Partial<IFaculty>): Promise<void> => {
    const fields: string[] = [];
    const params: any[] = [];

    const fieldMap: Record<string, string> = {
      name: 'name',
      email: 'email',
      phone: 'phone',
      designation: 'designation',
      qualification: 'qualification',
      isActive: 'isactive',
    };

    Object.keys(fieldMap).forEach((key) => {
      const val = (faculty as any)[key];
      if (val !== undefined) {
        fields.push(`${fieldMap[key]} = ?`);
        params.push(val);
      }
    });

    if (fields.length === 0) return;

    fields.push('updatedat = CURRENT_TIMESTAMP');
    params.push(id);

    await db.run(`UPDATE faculty SET ${fields.join(', ')} WHERE id = ?`, params);
  },

  softDelete: async (id: number): Promise<void> => {
    const fac = await facultyRepository.findById(id);
    if (fac && fac.userId) {
      await db.run('UPDATE users SET is_active = false, isactive = 0 WHERE id = ?', [fac.userId]);
    }
    await db.run('UPDATE faculty SET isactive = 0, updatedat = CURRENT_TIMESTAMP WHERE id = ?', [
      id,
    ]);
  },

  getAllFaculty: async (): Promise<IFaculty[]> => {
    const rows = await db.all<any>('SELECT * FROM faculty WHERE isactive = 1 ORDER BY name ASC');
    return rows.map(mapFacultyRow) as IFaculty[];
  },

  // Faculty Assignments mapping
  getAssignments: async (params?: { facultyId?: number }): Promise<IFacultyAssignment[]> => {
    let sql = `
      SELECT 
        fa.id, 
        fa.facultyid AS "facultyId", 
        fa.subjectid AS "subjectId", 
        fa.section, 
        fa.semester,
        f.name AS "facultyName", 
        f.facultyid AS "facultyCode", 
        s.subject_code AS "subjectCode", 
        s.subject_name AS "subjectName"
      FROM faculty_assignments fa
      JOIN faculty f ON fa.facultyid = f.id
      JOIN subjects s ON fa.subjectid = s.id
    `;
    const queryParams: any[] = [];
    if (params?.facultyId) {
      sql += ' WHERE fa.facultyid = ?';
      queryParams.push(params.facultyId);
    }
    sql += ' ORDER BY s.subject_code ASC, fa.section ASC';
    return db.all<IFacultyAssignment>(sql, queryParams);
  },

  createAssignment: async (assignment: {
    facultyId: number;
    subjectId: number;
    section: string;
    semester: string;
  }): Promise<number> => {
    const res = await db.run(
      'INSERT INTO faculty_assignments (facultyid, subjectid, section, semester) VALUES (?, ?, ?, ?)',
      [assignment.facultyId, assignment.subjectId, assignment.section, assignment.semester]
    );
    return res.lastID!;
  },

  deleteAssignment: async (id: number): Promise<void> => {
    await db.run('DELETE FROM faculty_assignments WHERE id = ?', [id]);
  },
};
