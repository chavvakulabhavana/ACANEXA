import { pgAnalyticsRepository } from '../repositories/pgAnalytics.repository';
import { connectDB, closeDB } from '../config/database';

async function test() {
  await connectDB();
  const yw = await pgAnalyticsRepository.getYearWiseAnalytics();
  console.log(`--- YEAR-WISE ANALYTICS (${yw.session.sessionName}) ---`);
  console.log(`Graduated=${yw.graduatedCount}, Unclassified=${yw.unclassifiedCount}, Mismatches=${yw.mismatchCount}`);
  yw.years.forEach((y: any) => {
    console.log(`Year ${y.year} (${y.yearName}): Total=${y.totalStudents}, WithResults=${y.studentsWithResults}`);
    console.log('  Backlogs:', y.backlogDistribution);
    console.log('  Grades:', y.gradeDistribution);
  });

  console.log('\n--- DRILLDOWN TEST ---');
  const dd = await pgAnalyticsRepository.getStudentsDrilldown({ year: 2, metric: 'backlog', value: '1' });
  console.log(`Year 2 with 1 backlog: Count=${dd.totalCount}`);
  if (dd.students.length > 0) {
    const s = dd.students[0];
    console.log(`Sample: ${s.hallTicketNumber} - ${s.fullName} - Backlogs: ${s.backlogCount}`);
    console.log('Failed subjects:', s.failedSubjects);
  }

  const ddGrade = await pgAnalyticsRepository.getStudentsDrilldown({ year: 2, metric: 'grade', value: 'A+' });
  console.log(`\nYear 2 with Grade A+: Count=${ddGrade.totalCount}`);
  if (ddGrade.students.length > 0) {
    const s = ddGrade.students[0];
    console.log(`Sample: ${s.hallTicketNumber} - ${s.fullName} - CGPA: ${s.cgpa}`);
  }

  await closeDB();
}

test().catch(err => {
  console.error(err);
  process.exit(1);
});
