-- Migration 006: Add academic_year to subjects and safely backfill missing metadata
-- Additive & idempotent. Does NOT delete, truncate, or overwrite valid existing data.
-- Note: subjectcode and subjectname are GENERATED ALWAYS columns derived from subject_code / subject_name.

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS academic_year VARCHAR(32) DEFAULT '';

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS department VARCHAR(100) DEFAULT 'CSE';

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS semester VARCHAR(64) DEFAULT '';

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS credits INTEGER DEFAULT 4;

ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS isactive INTEGER DEFAULT 1;

-- Backfill blank semester from verified exam_results -> examinations -> semesters
UPDATE public.subjects s
SET semester = sub.sem_label,
    updated_at = CURRENT_TIMESTAMP
FROM (
  SELECT DISTINCT ON (er.subject_id)
    er.subject_id,
    CASE sem.semester_number
      WHEN 1 THEN '1-1'
      WHEN 2 THEN '1-2'
      WHEN 3 THEN '2-1'
      WHEN 4 THEN '2-2'
      WHEN 5 THEN '3-1'
      WHEN 6 THEN '3-2'
      WHEN 7 THEN '4-1'
      WHEN 8 THEN '4-2'
      ELSE sem.semester_name
    END AS sem_label
  FROM public.exam_results er
  JOIN public.examinations e ON e.id = er.examination_id
  JOIN public.semesters sem ON sem.id = e.semester_id
  ORDER BY er.subject_id, e.id DESC
) sub
WHERE s.id = sub.subject_id
  AND (s.semester IS NULL OR TRIM(s.semester) = '');

-- Backfill blank academic_year from verified exam_results -> examinations -> academic_sessions
UPDATE public.subjects s
SET academic_year = sub.ay_label,
    updated_at = CURRENT_TIMESTAMP
FROM (
  SELECT DISTINCT ON (er.subject_id)
    er.subject_id,
    CASE
      WHEN sess.session_name ~ '^\d{4}-\d{4}$'
        THEN LEFT(sess.session_name, 4) || '-' || RIGHT(sess.session_name, 2)
      ELSE TRIM(sess.session_name)
    END AS ay_label
  FROM public.exam_results er
  JOIN public.examinations e ON e.id = er.examination_id
  JOIN public.academic_sessions sess ON sess.id = e.academic_session_id
  ORDER BY er.subject_id, e.id DESC
) sub
WHERE s.id = sub.subject_id
  AND (s.academic_year IS NULL OR TRIM(s.academic_year) = '');

-- Backfill blank semester from curriculum_subjects if linked
UPDATE public.subjects s
SET semester = sub.sem_label,
    updated_at = CURRENT_TIMESTAMP
FROM (
  SELECT DISTINCT ON (cs.subject_id)
    cs.subject_id,
    CASE sem.semester_number
      WHEN 1 THEN '1-1'
      WHEN 2 THEN '1-2'
      WHEN 3 THEN '2-1'
      WHEN 4 THEN '2-2'
      WHEN 5 THEN '3-1'
      WHEN 6 THEN '3-2'
      WHEN 7 THEN '4-1'
      WHEN 8 THEN '4-2'
      ELSE sem.semester_name
    END AS sem_label
  FROM public.curriculum_subjects cs
  JOIN public.semesters sem ON sem.id = cs.semester_id
  ORDER BY cs.subject_id, cs.id DESC
) sub
WHERE s.id = sub.subject_id
  AND (s.semester IS NULL OR TRIM(s.semester) = '');

-- Helpful non-destructive indexes
CREATE INDEX IF NOT EXISTS idx_subjects_isactive ON public.subjects (isactive);
CREATE INDEX IF NOT EXISTS idx_subjects_sem_year ON public.subjects (semester, academic_year);
