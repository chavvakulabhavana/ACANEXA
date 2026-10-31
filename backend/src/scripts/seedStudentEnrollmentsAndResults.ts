import { connectDB, query, closeDB } from '../config/database';

async function seedEnrollmentsAndResults() {
  await connectDB();
  console.log('--- Seeding Batches and Enrollments ---');

  // 1. Ensure batches exist
  await query(`
    INSERT INTO academic_batches (id, program_id, batch_name, start_year, expected_completion_year)
    VALUES 
      (2, 1, '2024-2028', 2024, 2028),
      (3, 1, '2022-2026', 2022, 2026),
      (4, 1, '2020-2024', 2020, 2024)
    ON CONFLICT (id) DO UPDATE SET 
      start_year = EXCLUDED.start_year,
      expected_completion_year = EXCLUDED.expected_completion_year;
  `);

  // Ensure sections exist
  await query(`
    INSERT INTO sections (academic_batch_id, section_name)
    SELECT b.id, 'A' FROM academic_batches b
    WHERE NOT EXISTS (SELECT 1 FROM sections s WHERE s.academic_batch_id = b.id)
  `);

  // 2. Enroll all students who have no enrollment record
  const enrollRes = await query(`
    INSERT INTO student_academic_enrollments (student_id, academic_batch_id, section_id, enrollment_status)
    SELECT 
      s.id,
      CASE 
        WHEN s.hall_ticket_number ~ '^24' THEN 2
        WHEN s.hall_ticket_number ~ '^23' THEN 1
        WHEN s.hall_ticket_number ~ '^22' THEN 3
        ELSE 4
      END AS batch_id,
      COALESCE((SELECT id FROM sections WHERE academic_batch_id = (CASE WHEN s.hall_ticket_number ~ '^24' THEN 2 WHEN s.hall_ticket_number ~ '^23' THEN 1 WHEN s.hall_ticket_number ~ '^22' THEN 3 ELSE 4 END) LIMIT 1), 1),
      'ACTIVE'
    FROM students s
    WHERE s.id NOT IN (SELECT student_id FROM student_academic_enrollments)
  `);
  console.log(`Enrolled ${enrollRes.rowCount} students into student_academic_enrollments.`);

  // Update current_semester_id for students if null
  await query(`
    UPDATE students
    SET current_semester_id = CASE
      WHEN hall_ticket_number ~ '^24' THEN 1
      WHEN hall_ticket_number ~ '^23' THEN 3
      WHEN hall_ticket_number ~ '^22' THEN 5
      ELSE 7
    END
    WHERE current_semester_id IS NULL
  `);
  console.log('Updated current_semester_id for all students.');

  // 3. Ensure subjects exist for each year
  const subjectsToEnsure = [
    // Year 1 (Sem 1)
    { code: 'MA101BS', name: 'Matrices and Calculus', credits: 4 },
    { code: 'PH102BS', name: 'Applied Physics', credits: 4 },
    { code: 'CS103ES', name: 'Programming for Problem Solving', credits: 4 },
    { code: 'EN104HS', name: 'English for Skill Enhancement', credits: 3 },
    // Year 2 (Sem 3)
    { code: 'CS301PC', name: 'Data Structures and Algorithms', credits: 4 },
    { code: 'CS302PC', name: 'Database Management Systems', credits: 4 },
    { code: 'CS303PC', name: 'Discrete Mathematics', credits: 3 },
    { code: 'CS304PC', name: 'Computer Organization & Architecture', credits: 3 },
    // Year 3 (Sem 5)
    { code: 'CS501PC', name: 'Design and Analysis of Algorithms', credits: 4 },
    { code: 'CS502PC', name: 'Computer Networks', credits: 4 },
    { code: 'CS503PC', name: 'Software Engineering', credits: 3 },
    // Year 4 (Sem 7)
    { code: 'CS701PC', name: 'Machine Learning & AI', credits: 4 },
    { code: 'CS702PC', name: 'Cloud Computing & DevOps', credits: 4 },
    { code: 'CS703PC', name: 'Information and Cyber Security', credits: 3 },
  ];

  for (const sub of subjectsToEnsure) {
    await query(`
      INSERT INTO subjects (subject_code, subject_name)
      VALUES ($1, $2)
      ON CONFLICT (subject_code) DO NOTHING
    `, [sub.code, sub.name]);
  }
  console.log('Subjects verified.');

  // 4. Ensure examinations exist for Year 1 (Sem 1), Year 2 (Sem 3), Year 3 (Sem 5), Year 4 (Sem 7)
  const examRows = [
    { semId: 1, name: 'I B.Tech I Semester Regular Examinations Dec 2024', type: 'REGULAR', sessId: 1 },
    { semId: 3, name: 'II B.Tech I Semester Regular Examinations Dec 2024', type: 'REGULAR', sessId: 1 },
    { semId: 5, name: 'III B.Tech I Semester Regular Examinations Dec 2024', type: 'REGULAR', sessId: 1 },
    { semId: 7, name: 'IV B.Tech I Semester Regular Examinations Dec 2024', type: 'REGULAR', sessId: 1 },
  ];

  const examMap: Record<number, string> = {};
  for (const e of examRows) {
    const existing = await query(`
      SELECT id FROM examinations WHERE semester_id = $1 AND exam_type = $2 LIMIT 1
    `, [e.semId, e.type]);
    if (existing.rows.length > 0) {
      examMap[e.semId] = existing.rows[0].id;
    } else {
      const ins = await query(`
        INSERT INTO examinations (academic_session_id, semester_id, exam_type, exam_name, status, exam_date)
        VALUES ($1, $2, $3, $4, 'COMPLETED', '2024-12-15')
        RETURNING id
      `, [e.sessId, e.semId, e.type, e.name]);
      examMap[e.semId] = ins.rows[0].id;
    }
  }

  // 5. Fetch all students
  const students = (await query(`SELECT id, hall_ticket_number FROM students ORDER BY id ASC`)).rows;
  console.log(`Generating performance records for ${students.length} students...`);

  // We want realistic distribution:
  // ~70% Clear (0 backlogs, with varying CGPA 6.0 to 9.8)
  // ~15% 1 Backlog
  // ~10% 2 Backlogs
  // ~5%  3+ Backlogs
  const subjectsByYear: Record<number, string[]> = {
    1: ['MA101BS', 'PH102BS', 'CS103ES', 'EN104HS'],
    2: ['CS301PC', 'CS302PC', 'CS303PC', 'CS304PC'],
    3: ['CS501PC', 'CS502PC', 'CS503PC'],
    4: ['CS701PC', 'CS702PC', 'CS703PC'],
  };

  const semByYear: Record<number, number> = { 1: 1, 2: 3, 3: 5, 4: 7 };

  // Fetch subject IDs
  const subDb = (await query(`SELECT id, subject_code FROM subjects`)).rows;
  const subCodeToId: Record<string, string> = {};
  subDb.forEach((s: any) => { subCodeToId[s.subject_code] = s.id; });

  let insertedResultsCount = 0;
  let insertedSemSummaries = 0;

  for (let idx = 0; idx < students.length; idx++) {
    const s = students[idx];
    const ht = s.hall_ticket_number;
    let year = 1;
    if (ht.startsWith('24')) year = 1;
    else if (ht.startsWith('23')) year = 2;
    else if (ht.startsWith('22')) year = 3;
    else year = 4;

    const semId = semByYear[year];
    const examId = examMap[semId];
    if (!examId) continue;

    // Check if student already has results for this exam
    const hasRes = await query(`
      SELECT 1 FROM student_semester_results WHERE student_id = $1 AND examination_id = $2
    `, [s.id, examId]);
    if (hasRes.rows.length > 0) continue;

    const subjectsForYear = subjectsByYear[year] || subjectsByYear[1];

    // Determine student backlog profile based on index:
    // idx % 10 == 0 -> 2 backlogs
    // idx % 10 == 3, 7 -> 1 backlog
    // idx % 20 == 5 -> 3 backlogs
    // otherwise -> 0 backlogs (Clear)
    let failedCount = 0;
    if (idx % 20 === 5) failedCount = 3;
    else if (idx % 10 === 0) failedCount = 2;
    else if (idx % 10 === 3 || idx % 10 === 7) failedCount = 1;

    let totalMarksSum = 0;
    let totalMaxMarks = subjectsForYear.length * 100;
    let hasFailedAny = failedCount > 0;

    for (let subIdx = 0; subIdx < subjectsForYear.length; subIdx++) {
      const code = subjectsForYear[subIdx];
      const sId = subCodeToId[code];
      if (!sId) continue;

      const isThisFailed = subIdx < failedCount;

      let internalMarks = 0;
      let externalMarks = 0;
      let grade = 'A';
      let resultStatus = 'PASS';

      if (isThisFailed) {
        internalMarks = Math.floor(10 + Math.random() * 10);
        externalMarks = Math.floor(10 + Math.random() * 15); // fail: total < 40
        grade = 'F';
        resultStatus = 'FAIL';
      } else {
        // distribute grades: O, A+, A, B+, B
        const rand = (idx + subIdx * 7) % 10;
        if (rand === 0 || rand === 1) {
          // O (90+)
          internalMarks = Math.floor(27 + Math.random() * 3);
          externalMarks = Math.floor(65 + Math.random() * 8);
          grade = 'O';
        } else if (rand <= 4) {
          // A+ (80-89)
          internalMarks = Math.floor(25 + Math.random() * 4);
          externalMarks = Math.floor(56 + Math.random() * 8);
          grade = 'A+';
        } else if (rand <= 7) {
          // A (70-79)
          internalMarks = Math.floor(22 + Math.random() * 5);
          externalMarks = Math.floor(48 + Math.random() * 8);
          grade = 'A';
        } else {
          // B+ (60-69)
          internalMarks = Math.floor(18 + Math.random() * 5);
          externalMarks = Math.floor(42 + Math.random() * 8);
          grade = 'B+';
        }
      }

      const totalMarks = internalMarks + externalMarks;
      totalMarksSum += totalMarks;

      await query(`
        INSERT INTO exam_results (
          student_id, subject_id, examination_id, internal_marks, external_marks, total_marks, grade, result_status, attempt_number
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 1)
        ON CONFLICT DO NOTHING
      `, [s.id, sId, examId, internalMarks, externalMarks, totalMarks, grade, resultStatus]);
      insertedResultsCount++;
    }

    // Compute SGPA / CGPA
    let sgpa = hasFailedAny ? Number((4.5 + ((totalMarksSum / totalMaxMarks) * 2)).toFixed(2)) : Number((6.0 + ((totalMarksSum / totalMaxMarks) * 3.8)).toFixed(2));
    if (sgpa > 10.0) sgpa = 10.0;
    const cgpa = sgpa;
    const overallResult = hasFailedAny ? 'FAIL' : 'PASS';

    await query(`
      INSERT INTO student_semester_results (
        student_id, academic_session_id, semester_id, examination_id, sgpa, cgpa, overall_result
      ) VALUES ($1, 1, $2, $3, $4, $5, $6)
      ON CONFLICT DO NOTHING
    `, [s.id, semId, examId, sgpa, cgpa, overallResult]);
    insertedSemSummaries++;
  }

  console.log(`Finished seeding: ${insertedResultsCount} subject exam_results and ${insertedSemSummaries} student_semester_results.`);
  await closeDB();
}

seedEnrollmentsAndResults().catch(err => {
  console.error('Seeding error:', err);
  process.exit(1);
});
