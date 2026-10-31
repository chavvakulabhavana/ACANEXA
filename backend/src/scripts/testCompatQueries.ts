import { query, connectDB, closeDB } from '../config/database';
import { facultyRepository } from '../repositories/faculty.repository';
import { uploadRepository } from '../repositories/upload.repository';
import { studentRepository } from '../repositories/student.repository';

async function test() {
  await connectDB();
  console.log('Testing compatibility queries...');

  // 1. Faculty
  const faculty = await facultyRepository.getAllFaculty();
  console.log(`✅ Faculty loaded: ${faculty.length} members`);
  faculty.forEach(f => console.log(`   - ${f.name} (${f.facultyId})`));

  // 2. Upload history
  const uploads = await uploadRepository.getHistory();
  console.log(`✅ Upload history loaded: ${uploads.length} entries`);

  // 3. Students query with isActive
  const studentsCount = await query('SELECT COUNT(*) as count FROM students WHERE isActive = 1');
  console.log(`✅ Students isActive count: ${studentsCount.rows[0].count}`);

  // 4. Student repository search
  const studentSearch = await studentRepository.searchStudents({ limit: 5, offset: 0 });
  console.log(`✅ Student repository search loaded: ${studentSearch.count} students`);

  // 5. Subjects query with isActive
  const subjectsCount = await query('SELECT COUNT(*) as count FROM subjects WHERE isActive = 1');
  console.log(`✅ Subjects isActive count: ${subjectsCount.rows[0].count}`);

  await closeDB();
}

test().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
