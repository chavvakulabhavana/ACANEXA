-- =============================================================================
-- Migration 004: PostgreSQL Certificates and Achievements Tables
-- Safe & idempotent: additive only, preserves all existing data.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.certificates (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT REFERENCES public.students(id) ON DELETE CASCADE,
  hall_ticket_number VARCHAR(50) NOT NULL,
  type VARCHAR(100) NOT NULL,
  title VARCHAR(255) NOT NULL,
  issuing_organization VARCHAR(255) DEFAULT '',
  issue_date VARCHAR(50) DEFAULT '',
  certificate_url TEXT DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  remarks TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_certificates_ht_upper
  ON public.certificates (UPPER(hall_ticket_number));
CREATE INDEX IF NOT EXISTS idx_certificates_status
  ON public.certificates (status);
CREATE INDEX IF NOT EXISTS idx_certificates_student_id
  ON public.certificates (student_id);

CREATE TABLE IF NOT EXISTS public.achievements (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT REFERENCES public.students(id) ON DELETE CASCADE,
  hall_ticket_number VARCHAR(50) NOT NULL,
  category VARCHAR(100) NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT DEFAULT '',
  date VARCHAR(50) DEFAULT '',
  document_url TEXT DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  remarks TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_achievements_ht_upper
  ON public.achievements (UPPER(hall_ticket_number));
CREATE INDEX IF NOT EXISTS idx_achievements_status
  ON public.achievements (status);
CREATE INDEX IF NOT EXISTS idx_achievements_student_id
  ON public.achievements (student_id);

COMMIT;
