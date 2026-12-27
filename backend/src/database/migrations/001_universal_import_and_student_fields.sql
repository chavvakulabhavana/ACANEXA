-- =============================================================================
-- Migration 001: Extended Student Fields, Extra JSONB Storage, and
--                Universal Excel Import Audit Metadata
-- Safe & idempotent: additive only, preserves all existing records.
-- =============================================================================

BEGIN;

-- 1. Extended student master fields (preserves all existing rows & columns)
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS father_name VARCHAR(150),
  ADD COLUMN IF NOT EXISTS mother_name VARCHAR(150),
  ADD COLUMN IF NOT EXISTS parent_phone VARCHAR(30),
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS aadhaar_number VARCHAR(32),
  ADD COLUMN IF NOT EXISTS abc_id VARCHAR(64),
  ADD COLUMN IF NOT EXISTS branch VARCHAR(100),
  ADD COLUMN IF NOT EXISTS admission_year INTEGER,
  ADD COLUMN IF NOT EXISTS admission_type VARCHAR(50),
  ADD COLUMN IF NOT EXISTS admission_number VARCHAR(80),
  ADD COLUMN IF NOT EXISTS ssc_percentage NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS inter_percentage NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS previous_percentage NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS blood_group VARCHAR(15),
  ADD COLUMN IF NOT EXISTS category VARCHAR(50),
  ADD COLUMN IF NOT EXISTS religion VARCHAR(50),
  ADD COLUMN IF NOT EXISTS caste VARCHAR(80),
  ADD COLUMN IF NOT EXISTS nationality VARCHAR(50),
  ADD COLUMN IF NOT EXISTS photo_url TEXT,
  ADD COLUMN IF NOT EXISTS extra_data JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Enriched import audit columns on excel_uploads
ALTER TABLE public.excel_uploads
  ADD COLUMN IF NOT EXISTS import_type VARCHAR(50),
  ADD COLUMN IF NOT EXISTS sheet_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS uploaded_by_user_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS uploaded_by_name VARCHAR(150),
  ADD COLUMN IF NOT EXISTS inserted_rows INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_rows INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS skipped_rows INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS duplicate_rows INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS column_mapping JSONB,
  ADD COLUMN IF NOT EXISTS error_report JSONB;

-- 3. Helpful query & upsert indexes
CREATE INDEX IF NOT EXISTS idx_students_hall_ticket_upper
  ON public.students (UPPER(hall_ticket_number));

CREATE INDEX IF NOT EXISTS idx_students_full_name_lower
  ON public.students (LOWER(full_name));

CREATE INDEX IF NOT EXISTS idx_students_extra_data_gin
  ON public.students USING gin (extra_data);

CREATE INDEX IF NOT EXISTS idx_excel_uploads_file_hash
  ON public.excel_uploads (file_hash);

CREATE INDEX IF NOT EXISTS idx_excel_uploads_uploaded_at
  ON public.excel_uploads (uploaded_at DESC);

COMMIT;
