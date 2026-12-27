-- =============================================================================
-- Migration 007: Faculty Self-Service Certificates & Achievements
-- Safe & idempotent: additive only. Separate from student certificates/achievements.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.faculty_certificates (
  id BIGSERIAL PRIMARY KEY,
  faculty_id INTEGER NOT NULL REFERENCES public.faculty(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  issuing_organization VARCHAR(255) NOT NULL,
  issue_date DATE NOT NULL,
  expiry_date DATE,
  description TEXT NOT NULL DEFAULT '',
  file_url TEXT NOT NULL DEFAULT '',
  file_name VARCHAR(255) NOT NULL DEFAULT '',
  file_mime_type VARCHAR(100) NOT NULL DEFAULT '',
  file_size INTEGER,
  storage_provider VARCHAR(20) NOT NULL DEFAULT 'local' CHECK (storage_provider IN ('cloudinary', 'local')),
  storage_key TEXT NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  remarks TEXT NOT NULL DEFAULT '',
  reviewed_by_user_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_faculty_certs_faculty_id
  ON public.faculty_certificates (faculty_id);
CREATE INDEX IF NOT EXISTS idx_faculty_certs_user_id
  ON public.faculty_certificates (user_id);
CREATE INDEX IF NOT EXISTS idx_faculty_certs_status
  ON public.faculty_certificates (status);
CREATE INDEX IF NOT EXISTS idx_faculty_certs_category
  ON public.faculty_certificates (category);
CREATE INDEX IF NOT EXISTS idx_faculty_certs_created_at
  ON public.faculty_certificates (created_at DESC);

CREATE TABLE IF NOT EXISTS public.faculty_achievements (
  id BIGSERIAL PRIMARY KEY,
  faculty_id INTEGER NOT NULL REFERENCES public.faculty(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  achievement_date DATE NOT NULL,
  issuing_organization VARCHAR(255) NOT NULL DEFAULT '',
  external_url TEXT NOT NULL DEFAULT '',
  file_url TEXT NOT NULL DEFAULT '',
  file_name VARCHAR(255) NOT NULL DEFAULT '',
  file_mime_type VARCHAR(100) NOT NULL DEFAULT '',
  file_size INTEGER,
  storage_provider VARCHAR(20) NOT NULL DEFAULT 'local' CHECK (storage_provider IN ('cloudinary', 'local')),
  storage_key TEXT NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  remarks TEXT NOT NULL DEFAULT '',
  reviewed_by_user_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_faculty_ach_faculty_id
  ON public.faculty_achievements (faculty_id);
CREATE INDEX IF NOT EXISTS idx_faculty_ach_user_id
  ON public.faculty_achievements (user_id);
CREATE INDEX IF NOT EXISTS idx_faculty_ach_status
  ON public.faculty_achievements (status);
CREATE INDEX IF NOT EXISTS idx_faculty_ach_category
  ON public.faculty_achievements (category);
CREATE INDEX IF NOT EXISTS idx_faculty_ach_created_at
  ON public.faculty_achievements (created_at DESC);

COMMIT;
