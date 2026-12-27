-- =============================================================================
-- Migration 003: Scalable Student Account Provisioning & First-Login Security
-- Safe & idempotent: additive only, preserves all existing accounts/records.
-- =============================================================================

BEGIN;

-- 1. First-login password change tracking on users
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS account_provisioned_at TIMESTAMPTZ;

-- 2. Strict concurrency-safe uniqueness & scalability indexes
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_student_id
  ON public.users (student_id)
  WHERE student_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username_lower
  ON public.users (LOWER(username));

CREATE INDEX IF NOT EXISTS idx_users_role_active
  ON public.users (role, is_active);

CREATE INDEX IF NOT EXISTS idx_users_must_change_pw
  ON public.users (must_change_password)
  WHERE must_change_password = TRUE;

-- 3. Batch account provisioning audit log table
CREATE TABLE IF NOT EXISTS public.account_provisioning_logs (
  id BIGSERIAL PRIMARY KEY,
  mode VARCHAR(30) NOT NULL DEFAULT 'BULK_ADMIN',
  requested_count INTEGER NOT NULL DEFAULT 0,
  created_count INTEGER NOT NULL DEFAULT 0,
  skipped_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  triggered_by_user_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  triggered_by_name VARCHAR(150),
  error_details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_acct_prov_logs_created_at
  ON public.account_provisioning_logs (created_at DESC);

COMMIT;
