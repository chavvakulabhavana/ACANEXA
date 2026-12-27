import fs from 'fs';
import path from 'path';

const fullDumpPath = path.resolve(__dirname, '../database/campus360_postgres.sql');
const cleanDumpPath = path.resolve(__dirname, '../database/campus360_clean_schema.sql');

const lines = fs.readFileSync(fullDumpPath, 'utf-8').split('\n');

// 1. DDL: Lines 0 to 1024
const ddl = lines.slice(0, 1025).join('\n');

// 2. Base data lines
const baseData = lines.filter((line) => {
  if (!line.startsWith('INSERT INTO public.')) return false;

  // Include only foundational tables
  if (
    line.startsWith('INSERT INTO public.departments ') ||
    line.startsWith('INSERT INTO public.programs ') ||
    line.startsWith('INSERT INTO public.academic_batches ') ||
    line.startsWith('INSERT INTO public.academic_sessions ') ||
    line.startsWith('INSERT INTO public.sections ') ||
    line.startsWith('INSERT INTO public.semesters ')
  ) {
    return true;
  }

  // Include ONLY the admin user
  if (line.startsWith('INSERT INTO public.users ') && line.includes("'admin@campus360.edu'")) {
    return true;
  }

  return false;
}).join('\n');

// 3. Clean sequences
const sequenceResets = `
SELECT pg_catalog.setval('public.academic_batches_id_seq', 4, true);
SELECT pg_catalog.setval('public.academic_sessions_id_seq', 4, true);
SELECT pg_catalog.setval('public.attendance_records_id_seq', 1, false);
SELECT pg_catalog.setval('public.attendance_sessions_id_seq', 1, false);
SELECT pg_catalog.setval('public.curriculum_subjects_id_seq', 1, false);
SELECT pg_catalog.setval('public.departments_id_seq', 1, true);
SELECT pg_catalog.setval('public.exam_results_id_seq', 1, false);
SELECT pg_catalog.setval('public.examinations_id_seq', 1, false);
SELECT pg_catalog.setval('public.excel_uploads_id_seq', 1, false);
SELECT pg_catalog.setval('public.faculty_assignments_id_seq', 1, false);
SELECT pg_catalog.setval('public.faculty_id_seq', 1, false);
SELECT pg_catalog.setval('public.programs_id_seq', 1, true);
SELECT pg_catalog.setval('public.sections_id_seq', 6, true);
SELECT pg_catalog.setval('public.semesters_id_seq', 8, true);
SELECT pg_catalog.setval('public.student_academic_enrollments_id_seq', 1, false);
SELECT pg_catalog.setval('public.student_semester_results_id_seq', 1, false);
SELECT pg_catalog.setval('public.students_id_seq', 1, false);
SELECT pg_catalog.setval('public.subjects_id_seq', 1, false);
SELECT pg_catalog.setval('public.upload_history_id_seq', 1, false);
SELECT pg_catalog.setval('public.users_id_seq', 1, true);
`;

// 4. Constraints & Indexes: lines 3050 to end
const constraints = lines.slice(3050).join('\n');

const cleanDumpContent = [
  '--',
  '-- AcaNexa — Clean Production / Ready-to-Use Database Schema',
  '-- Contains: Full 20-table schema, academic structure, and Admin account',
  '-- Ready for live creation of Faculty, Students, Subjects & Marks',
  '--',
  ddl,
  '\n-- Baseline Academic Foundation Data',
  baseData,
  '\n-- Sequence Configuration',
  sequenceResets,
  '\n-- Constraints, Indexes and Relationships',
  constraints,
].join('\n');

fs.writeFileSync(cleanDumpPath, cleanDumpContent, 'utf-8');
console.log(`Generated clean schema SQL: ${cleanDumpPath} (${(cleanDumpContent.length / 1024).toFixed(1)} KB)`);
