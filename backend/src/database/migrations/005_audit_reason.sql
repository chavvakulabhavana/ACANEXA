-- Migration 005: Optional reason column on student_profile_audit_logs
ALTER TABLE public.student_profile_audit_logs
  ADD COLUMN IF NOT EXISTS reason TEXT;
