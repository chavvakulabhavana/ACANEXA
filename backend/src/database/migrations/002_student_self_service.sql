-- =============================================================================
-- Migration 002: Student Self-Service Profile Management, Correction Requests,
--                Profile Audit Logs, and PostgreSQL Notifications
-- Safe & idempotent: additive only, preserves all existing data.
-- =============================================================================

BEGIN;

-- 1. Additional self-service columns on students
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS emergency_contact VARCHAR(30),
  ADD COLUMN IF NOT EXISTS profile_updated_at TIMESTAMPTZ;

-- 2. Official-field correction requests (Student -> Admin approval workflow)
CREATE TABLE IF NOT EXISTS public.student_profile_correction_requests (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  requested_by_user_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  field_name VARCHAR(64) NOT NULL,
  current_value TEXT,
  requested_value TEXT NOT NULL,
  reason TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reviewed_by_user_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_by_name VARCHAR(150),
  reviewer_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_corr_req_student
  ON public.student_profile_correction_requests (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_corr_req_status
  ON public.student_profile_correction_requests (status, created_at DESC);

-- 3. Immutable profile change audit trail
CREATE TABLE IF NOT EXISTS public.student_profile_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  changed_by_user_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  changed_by_role VARCHAR(20) NOT NULL,
  changed_by_name VARCHAR(150),
  change_source VARCHAR(40) NOT NULL,
  field_name VARCHAR(64) NOT NULL,
  old_value TEXT,
  new_value TEXT,
  correction_request_id BIGINT REFERENCES public.student_profile_correction_requests(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_profile_audit_student
  ON public.student_profile_audit_logs (student_id, created_at DESC);

-- 4. Lightweight PostgreSQL notifications for self-service workflow events
CREATE TABLE IF NOT EXISTS public.self_service_notifications (
  id BIGSERIAL PRIMARY KEY,
  recipient_role VARCHAR(20),
  recipient_user_id BIGINT REFERENCES public.users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'PROFILE_CORRECTION',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ss_notif_user
  ON public.self_service_notifications (recipient_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ss_notif_role
  ON public.self_service_notifications (recipient_role, created_at DESC);

COMMIT;
