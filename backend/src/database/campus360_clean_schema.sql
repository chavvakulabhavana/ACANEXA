-- =============================================================================
-- AcaNexa — Clean Schema-Only PostgreSQL Definition (28 Tables, Zero Data/PII)
-- Safe for version control: contains NO personal records or password hashes.
-- Initialize with: npm run db:init  (or db:migrate + db:seed)
-- =============================================================================
--
-- PostgreSQL database dump
--


-- Dumped from database version 19.0
-- Dumped by pg_dump version 19.0

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
-- Removed for PostgreSQL 14-16 compatibility (PG 17+ only):
-- SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: academic_batches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_batches (
    id bigint NOT NULL,
    program_id bigint NOT NULL,
    batch_name character varying(50) NOT NULL,
    start_year integer NOT NULL,
    expected_completion_year integer NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_batch_years CHECK ((expected_completion_year >= start_year))
);


--
-- Name: academic_batches_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.academic_batches_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: academic_batches_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.academic_batches_id_seq OWNED BY public.academic_batches.id;


--
-- Name: academic_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_sessions (
    id bigint NOT NULL,
    session_name character varying(30) NOT NULL,
    start_date date,
    end_date date,
    is_active boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_session_dates CHECK (((end_date IS NULL) OR (start_date IS NULL) OR (end_date >= start_date)))
);


--
-- Name: academic_sessions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.academic_sessions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: academic_sessions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.academic_sessions_id_seq OWNED BY public.academic_sessions.id;


--
-- Name: account_provisioning_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.account_provisioning_logs (
    id bigint NOT NULL,
    mode character varying(30) DEFAULT 'BULK_ADMIN'::character varying NOT NULL,
    requested_count integer DEFAULT 0 NOT NULL,
    created_count integer DEFAULT 0 NOT NULL,
    skipped_count integer DEFAULT 0 NOT NULL,
    failed_count integer DEFAULT 0 NOT NULL,
    duration_ms integer DEFAULT 0 NOT NULL,
    triggered_by_user_id bigint,
    triggered_by_name character varying(150),
    error_details jsonb,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: account_provisioning_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.account_provisioning_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: account_provisioning_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.account_provisioning_logs_id_seq OWNED BY public.account_provisioning_logs.id;


--
-- Name: achievements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.achievements (
    id bigint NOT NULL,
    student_id bigint,
    hall_ticket_number character varying(50) NOT NULL,
    category character varying(100) NOT NULL,
    title character varying(255) NOT NULL,
    description text DEFAULT ''::text,
    date character varying(50) DEFAULT ''::character varying,
    document_url text DEFAULT ''::text,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    remarks text DEFAULT ''::text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT achievements_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'approved'::character varying, 'rejected'::character varying])::text[])))
);


--
-- Name: achievements_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.achievements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: achievements_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.achievements_id_seq OWNED BY public.achievements.id;


--
-- Name: attendance_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendance_records (
    id bigint NOT NULL,
    attendance_session_id bigint NOT NULL,
    student_id bigint NOT NULL,
    status character varying(20) NOT NULL,
    remarks character varying(255),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT attendance_records_status_check CHECK (((status)::text = ANY (ARRAY[('PRESENT'::character varying)::text, ('ABSENT'::character varying)::text, ('LATE'::character varying)::text, ('EXCUSED'::character varying)::text])))
);


--
-- Name: attendance_records_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.attendance_records_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: attendance_records_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.attendance_records_id_seq OWNED BY public.attendance_records.id;


--
-- Name: attendance_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendance_sessions (
    id bigint NOT NULL,
    academic_session_id bigint,
    semester_id bigint,
    section_id bigint NOT NULL,
    subject_id bigint NOT NULL,
    faculty_user_id bigint,
    session_date date NOT NULL,
    period_number smallint DEFAULT 1 NOT NULL,
    topic_covered character varying(500),
    is_locked boolean DEFAULT false NOT NULL,
    locked_at timestamp with time zone,
    locked_by bigint,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: attendance_sessions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.attendance_sessions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: attendance_sessions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.attendance_sessions_id_seq OWNED BY public.attendance_sessions.id;


--
-- Name: certificates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.certificates (
    id bigint NOT NULL,
    student_id bigint,
    hall_ticket_number character varying(50) NOT NULL,
    type character varying(100) NOT NULL,
    title character varying(255) NOT NULL,
    issuing_organization character varying(255) DEFAULT ''::character varying,
    issue_date character varying(50) DEFAULT ''::character varying,
    certificate_url text DEFAULT ''::text,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    remarks text DEFAULT ''::text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT certificates_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'approved'::character varying, 'rejected'::character varying])::text[])))
);


--
-- Name: certificates_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.certificates_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: certificates_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.certificates_id_seq OWNED BY public.certificates.id;


--
-- Name: curriculum_subjects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.curriculum_subjects (
    id bigint NOT NULL,
    academic_batch_id bigint NOT NULL,
    semester_id bigint NOT NULL,
    subject_id bigint NOT NULL,
    maximum_internal_marks numeric(5,2) DEFAULT 40,
    maximum_external_marks numeric(5,2) DEFAULT 60,
    maximum_total_marks numeric(5,2) DEFAULT 100,
    credits numeric(4,2),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: curriculum_subjects_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.curriculum_subjects_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: curriculum_subjects_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.curriculum_subjects_id_seq OWNED BY public.curriculum_subjects.id;


--
-- Name: departments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.departments (
    id bigint NOT NULL,
    department_code character varying(20) NOT NULL,
    department_name character varying(150) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: departments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.departments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: departments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.departments_id_seq OWNED BY public.departments.id;


--
-- Name: exam_results; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_results (
    id bigint NOT NULL,
    student_id bigint NOT NULL,
    subject_id bigint NOT NULL,
    examination_id bigint NOT NULL,
    internal_marks numeric(5,2),
    external_marks numeric(5,2),
    total_marks numeric(5,2),
    grade character varying(10),
    result_status character varying(20) NOT NULL,
    attempt_number integer DEFAULT 1 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_attempt_number CHECK ((attempt_number >= 1)),
    CONSTRAINT check_result_status CHECK (((result_status)::text = ANY (ARRAY[('PASS'::character varying)::text, ('FAIL'::character varying)::text, ('ABSENT'::character varying)::text, ('WITHHELD'::character varying)::text])))
);


--
-- Name: exam_results_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.exam_results_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: exam_results_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.exam_results_id_seq OWNED BY public.exam_results.id;


--
-- Name: examinations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.examinations (
    id bigint NOT NULL,
    academic_session_id bigint NOT NULL,
    semester_id bigint NOT NULL,
    exam_type character varying(30) NOT NULL,
    exam_name character varying(200) NOT NULL,
    exam_date date,
    status character varying(30) DEFAULT 'COMPLETED'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_exam_status CHECK (((status)::text = ANY (ARRAY[('DRAFT'::character varying)::text, ('COMPLETED'::character varying)::text, ('CANCELLED'::character varying)::text]))),
    CONSTRAINT check_exam_type CHECK (((exam_type)::text = ANY (ARRAY[('REGULAR'::character varying)::text, ('SUPPLEMENTARY'::character varying)::text])))
);


--
-- Name: examinations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.examinations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: examinations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.examinations_id_seq OWNED BY public.examinations.id;


--
-- Name: excel_uploads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.excel_uploads (
    id bigint NOT NULL,
    file_name character varying(255) NOT NULL,
    file_hash character varying(128),
    examination_id bigint,
    upload_status character varying(30) DEFAULT 'UPLOADED'::character varying NOT NULL,
    total_rows integer DEFAULT 0,
    successful_rows integer DEFAULT 0,
    failed_rows integer DEFAULT 0,
    error_message text,
    uploaded_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    import_type character varying(50),
    sheet_name character varying(255),
    uploaded_by_user_id bigint,
    uploaded_by_name character varying(150),
    inserted_rows integer DEFAULT 0 NOT NULL,
    updated_rows integer DEFAULT 0 NOT NULL,
    skipped_rows integer DEFAULT 0 NOT NULL,
    duplicate_rows integer DEFAULT 0 NOT NULL,
    column_mapping jsonb,
    error_report jsonb,
    CONSTRAINT check_upload_status CHECK (((upload_status)::text = ANY (ARRAY[('UPLOADED'::character varying)::text, ('VALIDATING'::character varying)::text, ('VALIDATED'::character varying)::text, ('PROCESSING'::character varying)::text, ('COMPLETED'::character varying)::text, ('FAILED'::character varying)::text])))
);


--
-- Name: excel_uploads_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.excel_uploads_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: excel_uploads_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.excel_uploads_id_seq OWNED BY public.excel_uploads.id;


--
-- Name: faculty; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.faculty (
    id integer NOT NULL,
    userid bigint NOT NULL,
    facultyid character varying(50) NOT NULL,
    name character varying(150) NOT NULL,
    email character varying(150) NOT NULL,
    phone character varying(50) DEFAULT ''::character varying,
    designation character varying(100) DEFAULT ''::character varying,
    qualification character varying(100) DEFAULT ''::character varying,
    isactive integer DEFAULT 1,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: faculty_achievements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.faculty_achievements (
    id bigint NOT NULL,
    faculty_id integer NOT NULL,
    user_id bigint NOT NULL,
    title character varying(255) NOT NULL,
    category character varying(100) NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    achievement_date date NOT NULL,
    issuing_organization character varying(255) DEFAULT ''::character varying NOT NULL,
    external_url text DEFAULT ''::text NOT NULL,
    file_url text DEFAULT ''::text NOT NULL,
    file_name character varying(255) DEFAULT ''::character varying NOT NULL,
    file_mime_type character varying(100) DEFAULT ''::character varying NOT NULL,
    file_size integer,
    storage_provider character varying(20) DEFAULT 'local'::character varying NOT NULL,
    storage_key text DEFAULT ''::text NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    remarks text DEFAULT ''::text NOT NULL,
    reviewed_by_user_id bigint,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT faculty_achievements_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'approved'::character varying, 'rejected'::character varying])::text[]))),
    CONSTRAINT faculty_achievements_storage_provider_check CHECK (((storage_provider)::text = ANY ((ARRAY['cloudinary'::character varying, 'local'::character varying])::text[])))
);


--
-- Name: faculty_achievements_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.faculty_achievements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: faculty_achievements_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.faculty_achievements_id_seq OWNED BY public.faculty_achievements.id;


--
-- Name: faculty_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.faculty_assignments (
    id integer NOT NULL,
    facultyid integer NOT NULL,
    subjectid integer NOT NULL,
    section character varying(50) NOT NULL,
    semester character varying(50) NOT NULL,
    createdat timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updatedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: faculty_assignments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.faculty_assignments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: faculty_assignments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.faculty_assignments_id_seq OWNED BY public.faculty_assignments.id;


--
-- Name: faculty_certificates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.faculty_certificates (
    id bigint NOT NULL,
    faculty_id integer NOT NULL,
    user_id bigint NOT NULL,
    title character varying(255) NOT NULL,
    category character varying(100) NOT NULL,
    issuing_organization character varying(255) NOT NULL,
    issue_date date NOT NULL,
    expiry_date date,
    description text DEFAULT ''::text NOT NULL,
    file_url text DEFAULT ''::text NOT NULL,
    file_name character varying(255) DEFAULT ''::character varying NOT NULL,
    file_mime_type character varying(100) DEFAULT ''::character varying NOT NULL,
    file_size integer,
    storage_provider character varying(20) DEFAULT 'local'::character varying NOT NULL,
    storage_key text DEFAULT ''::text NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    remarks text DEFAULT ''::text NOT NULL,
    reviewed_by_user_id bigint,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT faculty_certificates_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'approved'::character varying, 'rejected'::character varying])::text[]))),
    CONSTRAINT faculty_certificates_storage_provider_check CHECK (((storage_provider)::text = ANY ((ARRAY['cloudinary'::character varying, 'local'::character varying])::text[])))
);


--
-- Name: faculty_certificates_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.faculty_certificates_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: faculty_certificates_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.faculty_certificates_id_seq OWNED BY public.faculty_certificates.id;


--
-- Name: faculty_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.faculty_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: faculty_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.faculty_id_seq OWNED BY public.faculty.id;


--
-- Name: programs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.programs (
    id bigint NOT NULL,
    department_id bigint NOT NULL,
    program_code character varying(30) NOT NULL,
    program_name character varying(150) NOT NULL,
    degree character varying(50) NOT NULL,
    duration_years integer DEFAULT 4 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: programs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.programs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: programs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.programs_id_seq OWNED BY public.programs.id;


--
-- Name: sections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sections (
    id bigint NOT NULL,
    academic_batch_id bigint NOT NULL,
    section_name character varying(20) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: sections_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sections_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sections_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sections_id_seq OWNED BY public.sections.id;


--
-- Name: self_service_notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.self_service_notifications (
    id bigint NOT NULL,
    recipient_role character varying(20),
    recipient_user_id bigint,
    title character varying(200) NOT NULL,
    message text NOT NULL,
    category character varying(40) DEFAULT 'PROFILE_CORRECTION'::character varying NOT NULL,
    is_read boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: self_service_notifications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.self_service_notifications_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: self_service_notifications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.self_service_notifications_id_seq OWNED BY public.self_service_notifications.id;


--
-- Name: semesters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.semesters (
    id bigint NOT NULL,
    semester_number integer NOT NULL,
    year_number integer NOT NULL,
    semester_name character varying(100) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_semester_number CHECK (((semester_number >= 1) AND (semester_number <= 8))),
    CONSTRAINT check_year_number CHECK (((year_number >= 1) AND (year_number <= 4)))
);


--
-- Name: semesters_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.semesters_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: semesters_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.semesters_id_seq OWNED BY public.semesters.id;


--
-- Name: student_academic_enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_academic_enrollments (
    id bigint NOT NULL,
    student_id bigint NOT NULL,
    academic_batch_id bigint NOT NULL,
    section_id bigint,
    enrollment_status character varying(30) DEFAULT 'ACTIVE'::character varying NOT NULL,
    joined_date date,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: student_academic_enrollments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_academic_enrollments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_academic_enrollments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_academic_enrollments_id_seq OWNED BY public.student_academic_enrollments.id;


--
-- Name: student_profile_audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_profile_audit_logs (
    id bigint NOT NULL,
    student_id bigint NOT NULL,
    changed_by_user_id bigint,
    changed_by_role character varying(20) NOT NULL,
    changed_by_name character varying(150),
    change_source character varying(40) NOT NULL,
    field_name character varying(64) NOT NULL,
    old_value text,
    new_value text,
    correction_request_id bigint,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    reason text
);


--
-- Name: student_profile_audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_profile_audit_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_profile_audit_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_profile_audit_logs_id_seq OWNED BY public.student_profile_audit_logs.id;


--
-- Name: student_profile_correction_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_profile_correction_requests (
    id bigint NOT NULL,
    student_id bigint NOT NULL,
    requested_by_user_id bigint,
    field_name character varying(64) NOT NULL,
    current_value text,
    requested_value text NOT NULL,
    reason text,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    reviewed_by_user_id bigint,
    reviewed_by_name character varying(150),
    reviewer_notes text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    reviewed_at timestamp with time zone,
    CONSTRAINT student_profile_correction_requests_status_check CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])))
);


--
-- Name: student_profile_correction_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_profile_correction_requests_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_profile_correction_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_profile_correction_requests_id_seq OWNED BY public.student_profile_correction_requests.id;


--
-- Name: student_semester_results; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_semester_results (
    id bigint NOT NULL,
    student_id bigint NOT NULL,
    academic_session_id bigint NOT NULL,
    semester_id bigint NOT NULL,
    examination_id bigint NOT NULL,
    sgpa numeric(4,2),
    cgpa numeric(4,2),
    total_credits numeric(6,2),
    earned_credits numeric(6,2),
    overall_result character varying(20),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT check_cgpa CHECK (((cgpa IS NULL) OR ((cgpa >= (0)::numeric) AND (cgpa <= (10)::numeric)))),
    CONSTRAINT check_overall_result CHECK (((overall_result IS NULL) OR ((overall_result)::text = ANY (ARRAY[('PASS'::character varying)::text, ('FAIL'::character varying)::text, ('PROMOTED'::character varying)::text, ('WITHHELD'::character varying)::text])))),
    CONSTRAINT check_sgpa CHECK (((sgpa IS NULL) OR ((sgpa >= (0)::numeric) AND (sgpa <= (10)::numeric))))
);


--
-- Name: student_semester_results_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_semester_results_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_semester_results_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_semester_results_id_seq OWNED BY public.student_semester_results.id;


--
-- Name: students; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.students (
    id bigint NOT NULL,
    hall_ticket_number character varying(50) NOT NULL,
    full_name character varying(200) NOT NULL,
    gender character varying(20),
    date_of_birth date,
    email character varying(150),
    phone_number character varying(20),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    academic_status character varying(20) DEFAULT 'ACTIVE'::character varying,
    current_semester_id bigint,
    isactive integer DEFAULT 1,
    hallticketnumber character varying(50) GENERATED ALWAYS AS (hall_ticket_number) STORED,
    name character varying(255) GENERATED ALWAYS AS (full_name) STORED,
    mobile character varying(50) GENERATED ALWAYS AS (phone_number) STORED,
    section character varying(50) DEFAULT 'A'::character varying,
    year integer DEFAULT 2,
    father_name character varying(150),
    mother_name character varying(150),
    parent_phone character varying(30),
    address text,
    aadhaar_number character varying(32),
    abc_id character varying(64),
    branch character varying(100),
    admission_year integer,
    admission_type character varying(50),
    admission_number character varying(80),
    ssc_percentage numeric(5,2),
    inter_percentage numeric(5,2),
    previous_percentage numeric(5,2),
    blood_group character varying(15),
    category character varying(50),
    religion character varying(50),
    caste character varying(80),
    nationality character varying(50),
    photo_url text,
    extra_data jsonb DEFAULT '{}'::jsonb NOT NULL,
    emergency_contact character varying(30),
    profile_updated_at timestamp with time zone
);


--
-- Name: students_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.students_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: students_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.students_id_seq OWNED BY public.students.id;


--
-- Name: subjects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subjects (
    id bigint NOT NULL,
    subject_code character varying(50) NOT NULL,
    subject_name character varying(200) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    isactive integer DEFAULT 1,
    subjectcode character varying(50) GENERATED ALWAYS AS (subject_code) STORED,
    subjectname character varying(255) GENERATED ALWAYS AS (subject_name) STORED,
    department character varying(50) DEFAULT 'CSE'::character varying,
    semester character varying(50) DEFAULT ''::character varying,
    credits integer DEFAULT 4,
    academic_year character varying(32) DEFAULT ''::character varying
);


--
-- Name: subjects_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.subjects_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: subjects_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.subjects_id_seq OWNED BY public.subjects.id;


--
-- Name: upload_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.upload_history (
    id integer NOT NULL,
    uploadedby bigint NOT NULL,
    filename character varying(255) NOT NULL,
    semester character varying(50) DEFAULT ''::character varying,
    year character varying(50) DEFAULT ''::character varying,
    recordsimported integer DEFAULT 0,
    status character varying(50) DEFAULT 'Success'::character varying,
    uploadedat timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: upload_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.upload_history_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: upload_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.upload_history_id_seq OWNED BY public.upload_history.id;


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id bigint DEFAULT nextval('public.users_id_seq'::regclass) NOT NULL,
    username character varying(100) NOT NULL,
    email character varying(255) NOT NULL,
    password_hash character varying(255) NOT NULL,
    role character varying(20) NOT NULL,
    student_id bigint,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    isactive integer DEFAULT 1,
    must_change_password boolean DEFAULT false NOT NULL,
    password_changed_at timestamp with time zone,
    account_provisioned_at timestamp with time zone,
    CONSTRAINT users_role_check CHECK (((role)::text = ANY (ARRAY[('admin'::character varying)::text, ('faculty'::character varying)::text, ('student'::character varying)::text])))
);


--
-- Name: academic_batches id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_batches ALTER COLUMN id SET DEFAULT nextval('public.academic_batches_id_seq'::regclass);


--
-- Name: academic_sessions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_sessions ALTER COLUMN id SET DEFAULT nextval('public.academic_sessions_id_seq'::regclass);


--
-- Name: account_provisioning_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_provisioning_logs ALTER COLUMN id SET DEFAULT nextval('public.account_provisioning_logs_id_seq'::regclass);


--
-- Name: achievements id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.achievements ALTER COLUMN id SET DEFAULT nextval('public.achievements_id_seq'::regclass);


--
-- Name: attendance_records id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_records ALTER COLUMN id SET DEFAULT nextval('public.attendance_records_id_seq'::regclass);


--
-- Name: attendance_sessions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_sessions ALTER COLUMN id SET DEFAULT nextval('public.attendance_sessions_id_seq'::regclass);


--
-- Name: certificates id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificates ALTER COLUMN id SET DEFAULT nextval('public.certificates_id_seq'::regclass);


--
-- Name: curriculum_subjects id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curriculum_subjects ALTER COLUMN id SET DEFAULT nextval('public.curriculum_subjects_id_seq'::regclass);


--
-- Name: departments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments ALTER COLUMN id SET DEFAULT nextval('public.departments_id_seq'::regclass);


--
-- Name: exam_results id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_results ALTER COLUMN id SET DEFAULT nextval('public.exam_results_id_seq'::regclass);


--
-- Name: examinations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.examinations ALTER COLUMN id SET DEFAULT nextval('public.examinations_id_seq'::regclass);


--
-- Name: excel_uploads id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.excel_uploads ALTER COLUMN id SET DEFAULT nextval('public.excel_uploads_id_seq'::regclass);


--
-- Name: faculty id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty ALTER COLUMN id SET DEFAULT nextval('public.faculty_id_seq'::regclass);


--
-- Name: faculty_achievements id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_achievements ALTER COLUMN id SET DEFAULT nextval('public.faculty_achievements_id_seq'::regclass);


--
-- Name: faculty_assignments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_assignments ALTER COLUMN id SET DEFAULT nextval('public.faculty_assignments_id_seq'::regclass);


--
-- Name: faculty_certificates id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_certificates ALTER COLUMN id SET DEFAULT nextval('public.faculty_certificates_id_seq'::regclass);


--
-- Name: programs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programs ALTER COLUMN id SET DEFAULT nextval('public.programs_id_seq'::regclass);


--
-- Name: sections id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sections ALTER COLUMN id SET DEFAULT nextval('public.sections_id_seq'::regclass);


--
-- Name: self_service_notifications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.self_service_notifications ALTER COLUMN id SET DEFAULT nextval('public.self_service_notifications_id_seq'::regclass);


--
-- Name: semesters id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.semesters ALTER COLUMN id SET DEFAULT nextval('public.semesters_id_seq'::regclass);


--
-- Name: student_academic_enrollments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_academic_enrollments ALTER COLUMN id SET DEFAULT nextval('public.student_academic_enrollments_id_seq'::regclass);


--
-- Name: student_profile_audit_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_audit_logs ALTER COLUMN id SET DEFAULT nextval('public.student_profile_audit_logs_id_seq'::regclass);


--
-- Name: student_profile_correction_requests id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_correction_requests ALTER COLUMN id SET DEFAULT nextval('public.student_profile_correction_requests_id_seq'::regclass);


--
-- Name: student_semester_results id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_semester_results ALTER COLUMN id SET DEFAULT nextval('public.student_semester_results_id_seq'::regclass);


--
-- Name: students id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students ALTER COLUMN id SET DEFAULT nextval('public.students_id_seq'::regclass);


--
-- Name: subjects id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subjects ALTER COLUMN id SET DEFAULT nextval('public.subjects_id_seq'::regclass);


--
-- Name: upload_history id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.upload_history ALTER COLUMN id SET DEFAULT nextval('public.upload_history_id_seq'::regclass);


--
-- Name: academic_batches academic_batches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_batches
    ADD CONSTRAINT academic_batches_pkey PRIMARY KEY (id);


--
-- Name: academic_sessions academic_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_sessions
    ADD CONSTRAINT academic_sessions_pkey PRIMARY KEY (id);


--
-- Name: academic_sessions academic_sessions_session_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_sessions
    ADD CONSTRAINT academic_sessions_session_name_key UNIQUE (session_name);


--
-- Name: account_provisioning_logs account_provisioning_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_provisioning_logs
    ADD CONSTRAINT account_provisioning_logs_pkey PRIMARY KEY (id);


--
-- Name: achievements achievements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.achievements
    ADD CONSTRAINT achievements_pkey PRIMARY KEY (id);


--
-- Name: attendance_records attendance_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_records
    ADD CONSTRAINT attendance_records_pkey PRIMARY KEY (id);


--
-- Name: attendance_sessions attendance_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_sessions
    ADD CONSTRAINT attendance_sessions_pkey PRIMARY KEY (id);


--
-- Name: certificates certificates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificates
    ADD CONSTRAINT certificates_pkey PRIMARY KEY (id);


--
-- Name: curriculum_subjects curriculum_subjects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curriculum_subjects
    ADD CONSTRAINT curriculum_subjects_pkey PRIMARY KEY (id);


--
-- Name: departments departments_department_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_department_code_key UNIQUE (department_code);


--
-- Name: departments departments_department_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_department_name_key UNIQUE (department_name);


--
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (id);


--
-- Name: exam_results exam_results_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_results
    ADD CONSTRAINT exam_results_pkey PRIMARY KEY (id);


--
-- Name: examinations examinations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.examinations
    ADD CONSTRAINT examinations_pkey PRIMARY KEY (id);


--
-- Name: excel_uploads excel_uploads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.excel_uploads
    ADD CONSTRAINT excel_uploads_pkey PRIMARY KEY (id);


--
-- Name: faculty_achievements faculty_achievements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_achievements
    ADD CONSTRAINT faculty_achievements_pkey PRIMARY KEY (id);


--
-- Name: faculty_assignments faculty_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_assignments
    ADD CONSTRAINT faculty_assignments_pkey PRIMARY KEY (id);


--
-- Name: faculty_certificates faculty_certificates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_certificates
    ADD CONSTRAINT faculty_certificates_pkey PRIMARY KEY (id);


--
-- Name: faculty faculty_facultyid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty
    ADD CONSTRAINT faculty_facultyid_key UNIQUE (facultyid);


--
-- Name: faculty faculty_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty
    ADD CONSTRAINT faculty_pkey PRIMARY KEY (id);


--
-- Name: programs programs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programs
    ADD CONSTRAINT programs_pkey PRIMARY KEY (id);


--
-- Name: programs programs_program_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programs
    ADD CONSTRAINT programs_program_code_key UNIQUE (program_code);


--
-- Name: sections sections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT sections_pkey PRIMARY KEY (id);


--
-- Name: self_service_notifications self_service_notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.self_service_notifications
    ADD CONSTRAINT self_service_notifications_pkey PRIMARY KEY (id);


--
-- Name: semesters semesters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.semesters
    ADD CONSTRAINT semesters_pkey PRIMARY KEY (id);


--
-- Name: semesters semesters_semester_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.semesters
    ADD CONSTRAINT semesters_semester_name_key UNIQUE (semester_name);


--
-- Name: semesters semesters_semester_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.semesters
    ADD CONSTRAINT semesters_semester_number_key UNIQUE (semester_number);


--
-- Name: student_academic_enrollments student_academic_enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_academic_enrollments
    ADD CONSTRAINT student_academic_enrollments_pkey PRIMARY KEY (id);


--
-- Name: student_profile_audit_logs student_profile_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_audit_logs
    ADD CONSTRAINT student_profile_audit_logs_pkey PRIMARY KEY (id);


--
-- Name: student_profile_correction_requests student_profile_correction_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_correction_requests
    ADD CONSTRAINT student_profile_correction_requests_pkey PRIMARY KEY (id);


--
-- Name: student_semester_results student_semester_results_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_semester_results
    ADD CONSTRAINT student_semester_results_pkey PRIMARY KEY (id);


--
-- Name: students students_hall_ticket_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_hall_ticket_number_key UNIQUE (hall_ticket_number);


--
-- Name: students students_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_pkey PRIMARY KEY (id);


--
-- Name: subjects subjects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_pkey PRIMARY KEY (id);


--
-- Name: subjects subjects_subject_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_subject_code_key UNIQUE (subject_code);


--
-- Name: curriculum_subjects unique_curriculum_subject; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curriculum_subjects
    ADD CONSTRAINT unique_curriculum_subject UNIQUE (academic_batch_id, semester_id, subject_id);


--
-- Name: sections unique_section_per_batch; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT unique_section_per_batch UNIQUE (academic_batch_id, section_name);


--
-- Name: student_semester_results unique_student_semester_exam; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_semester_results
    ADD CONSTRAINT unique_student_semester_exam UNIQUE (student_id, semester_id, examination_id);


--
-- Name: exam_results unique_student_subject_exam; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_results
    ADD CONSTRAINT unique_student_subject_exam UNIQUE (student_id, subject_id, examination_id);


--
-- Name: upload_history upload_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.upload_history
    ADD CONSTRAINT upload_history_pkey PRIMARY KEY (id);


--
-- Name: attendance_sessions uq_session_schedule; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_sessions
    ADD CONSTRAINT uq_session_schedule UNIQUE (section_id, subject_id, session_date, period_number);


--
-- Name: attendance_records uq_session_student; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_records
    ADD CONSTRAINT uq_session_student UNIQUE (attendance_session_id, student_id);


--
-- Name: users uq_users_email; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT uq_users_email UNIQUE (email);


--
-- Name: users uq_users_username; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT uq_users_username UNIQUE (username);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: idx_acct_prov_logs_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_acct_prov_logs_created_at ON public.account_provisioning_logs USING btree (created_at DESC);


--
-- Name: idx_achievements_ht_upper; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_achievements_ht_upper ON public.achievements USING btree (upper((hall_ticket_number)::text));


--
-- Name: idx_achievements_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_achievements_status ON public.achievements USING btree (status);


--
-- Name: idx_achievements_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_achievements_student_id ON public.achievements USING btree (student_id);


--
-- Name: idx_att_record_session_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_att_record_session_status ON public.attendance_records USING btree (attendance_session_id, status);


--
-- Name: idx_att_record_student; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_att_record_student ON public.attendance_records USING btree (student_id);


--
-- Name: idx_att_session_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_att_session_date ON public.attendance_sessions USING btree (session_date);


--
-- Name: idx_att_session_faculty; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_att_session_faculty ON public.attendance_sessions USING btree (faculty_user_id);


--
-- Name: idx_att_session_lookup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_att_session_lookup ON public.attendance_sessions USING btree (subject_id, section_id, session_date);


--
-- Name: idx_certificates_ht_upper; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_certificates_ht_upper ON public.certificates USING btree (upper((hall_ticket_number)::text));


--
-- Name: idx_certificates_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_certificates_status ON public.certificates USING btree (status);


--
-- Name: idx_certificates_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_certificates_student_id ON public.certificates USING btree (student_id);


--
-- Name: idx_corr_req_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_corr_req_status ON public.student_profile_correction_requests USING btree (status, created_at DESC);


--
-- Name: idx_corr_req_student; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_corr_req_student ON public.student_profile_correction_requests USING btree (student_id, created_at DESC);


--
-- Name: idx_excel_uploads_file_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_excel_uploads_file_hash ON public.excel_uploads USING btree (file_hash);


--
-- Name: idx_excel_uploads_uploaded_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_excel_uploads_uploaded_at ON public.excel_uploads USING btree (uploaded_at DESC);


--
-- Name: idx_faculty_ach_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faculty_ach_category ON public.faculty_achievements USING btree (category);


--
-- Name: idx_faculty_ach_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faculty_ach_created_at ON public.faculty_achievements USING btree (created_at DESC);


--
-- Name: idx_faculty_ach_faculty_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faculty_ach_faculty_id ON public.faculty_achievements USING btree (faculty_id);


--
-- Name: idx_faculty_ach_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faculty_ach_status ON public.faculty_achievements USING btree (status);


--
-- Name: idx_faculty_ach_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faculty_ach_user_id ON public.faculty_achievements USING btree (user_id);


--
-- Name: idx_faculty_certs_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faculty_certs_category ON public.faculty_certificates USING btree (category);


--
-- Name: idx_faculty_certs_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faculty_certs_created_at ON public.faculty_certificates USING btree (created_at DESC);


--
-- Name: idx_faculty_certs_faculty_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faculty_certs_faculty_id ON public.faculty_certificates USING btree (faculty_id);


--
-- Name: idx_faculty_certs_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faculty_certs_status ON public.faculty_certificates USING btree (status);


--
-- Name: idx_faculty_certs_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faculty_certs_user_id ON public.faculty_certificates USING btree (user_id);


--
-- Name: idx_profile_audit_student; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_profile_audit_student ON public.student_profile_audit_logs USING btree (student_id, created_at DESC);


--
-- Name: idx_ss_notif_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ss_notif_role ON public.self_service_notifications USING btree (recipient_role, created_at DESC);


--
-- Name: idx_ss_notif_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ss_notif_user ON public.self_service_notifications USING btree (recipient_user_id, created_at DESC);


--
-- Name: idx_students_extra_data_gin; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_students_extra_data_gin ON public.students USING gin (extra_data);


--
-- Name: idx_students_full_name_lower; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_students_full_name_lower ON public.students USING btree (lower((full_name)::text));


--
-- Name: idx_students_hall_ticket_upper; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_students_hall_ticket_upper ON public.students USING btree (upper((hall_ticket_number)::text));


--
-- Name: idx_subjects_isactive; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_subjects_isactive ON public.subjects USING btree (isactive);


--
-- Name: idx_subjects_sem_year; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_subjects_sem_year ON public.subjects USING btree (semester, academic_year);


--
-- Name: idx_users_email_lower; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_email_lower ON public.users USING btree (lower((email)::text));


--
-- Name: idx_users_must_change_pw; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_must_change_pw ON public.users USING btree (must_change_password) WHERE (must_change_password = true);


--
-- Name: idx_users_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_role ON public.users USING btree (role);


--
-- Name: idx_users_role_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_role_active ON public.users USING btree (role, is_active);


--
-- Name: idx_users_username_lower; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_username_lower ON public.users USING btree (lower((username)::text));


--
-- Name: uq_users_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_users_student_id ON public.users USING btree (student_id) WHERE (student_id IS NOT NULL);


--
-- Name: uq_users_username_lower; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_users_username_lower ON public.users USING btree (lower((username)::text));


--
-- Name: account_provisioning_logs account_provisioning_logs_triggered_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_provisioning_logs
    ADD CONSTRAINT account_provisioning_logs_triggered_by_user_id_fkey FOREIGN KEY (triggered_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: achievements achievements_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.achievements
    ADD CONSTRAINT achievements_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: attendance_records attendance_records_attendance_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_records
    ADD CONSTRAINT attendance_records_attendance_session_id_fkey FOREIGN KEY (attendance_session_id) REFERENCES public.attendance_sessions(id) ON DELETE CASCADE;


--
-- Name: attendance_records attendance_records_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_records
    ADD CONSTRAINT attendance_records_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: attendance_sessions attendance_sessions_academic_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_sessions
    ADD CONSTRAINT attendance_sessions_academic_session_id_fkey FOREIGN KEY (academic_session_id) REFERENCES public.academic_sessions(id) ON DELETE CASCADE;


--
-- Name: attendance_sessions attendance_sessions_faculty_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_sessions
    ADD CONSTRAINT attendance_sessions_faculty_user_id_fkey FOREIGN KEY (faculty_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: attendance_sessions attendance_sessions_locked_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_sessions
    ADD CONSTRAINT attendance_sessions_locked_by_fkey FOREIGN KEY (locked_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: attendance_sessions attendance_sessions_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_sessions
    ADD CONSTRAINT attendance_sessions_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id) ON DELETE CASCADE;


--
-- Name: attendance_sessions attendance_sessions_semester_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_sessions
    ADD CONSTRAINT attendance_sessions_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;


--
-- Name: attendance_sessions attendance_sessions_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_sessions
    ADD CONSTRAINT attendance_sessions_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE CASCADE;


--
-- Name: certificates certificates_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificates
    ADD CONSTRAINT certificates_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: excel_uploads excel_uploads_uploaded_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.excel_uploads
    ADD CONSTRAINT excel_uploads_uploaded_by_user_id_fkey FOREIGN KEY (uploaded_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: faculty_achievements faculty_achievements_faculty_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_achievements
    ADD CONSTRAINT faculty_achievements_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculty(id) ON DELETE CASCADE;


--
-- Name: faculty_achievements faculty_achievements_reviewed_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_achievements
    ADD CONSTRAINT faculty_achievements_reviewed_by_user_id_fkey FOREIGN KEY (reviewed_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: faculty_achievements faculty_achievements_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_achievements
    ADD CONSTRAINT faculty_achievements_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: faculty_certificates faculty_certificates_faculty_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_certificates
    ADD CONSTRAINT faculty_certificates_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculty(id) ON DELETE CASCADE;


--
-- Name: faculty_certificates faculty_certificates_reviewed_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_certificates
    ADD CONSTRAINT faculty_certificates_reviewed_by_user_id_fkey FOREIGN KEY (reviewed_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: faculty_certificates faculty_certificates_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculty_certificates
    ADD CONSTRAINT faculty_certificates_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: academic_batches fk_batch_program; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_batches
    ADD CONSTRAINT fk_batch_program FOREIGN KEY (program_id) REFERENCES public.programs(id) ON DELETE RESTRICT;


--
-- Name: curriculum_subjects fk_curriculum_batch; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curriculum_subjects
    ADD CONSTRAINT fk_curriculum_batch FOREIGN KEY (academic_batch_id) REFERENCES public.academic_batches(id) ON DELETE RESTRICT;


--
-- Name: curriculum_subjects fk_curriculum_semester; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curriculum_subjects
    ADD CONSTRAINT fk_curriculum_semester FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE RESTRICT;


--
-- Name: curriculum_subjects fk_curriculum_subject; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curriculum_subjects
    ADD CONSTRAINT fk_curriculum_subject FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE RESTRICT;


--
-- Name: student_academic_enrollments fk_enrollment_batch; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_academic_enrollments
    ADD CONSTRAINT fk_enrollment_batch FOREIGN KEY (academic_batch_id) REFERENCES public.academic_batches(id) ON DELETE RESTRICT;


--
-- Name: student_academic_enrollments fk_enrollment_section; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_academic_enrollments
    ADD CONSTRAINT fk_enrollment_section FOREIGN KEY (section_id) REFERENCES public.sections(id) ON DELETE SET NULL;


--
-- Name: student_academic_enrollments fk_enrollment_student; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_academic_enrollments
    ADD CONSTRAINT fk_enrollment_student FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: examinations fk_exam_semester; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.examinations
    ADD CONSTRAINT fk_exam_semester FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE RESTRICT;


--
-- Name: examinations fk_exam_session; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.examinations
    ADD CONSTRAINT fk_exam_session FOREIGN KEY (academic_session_id) REFERENCES public.academic_sessions(id) ON DELETE RESTRICT;


--
-- Name: programs fk_program_department; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programs
    ADD CONSTRAINT fk_program_department FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE RESTRICT;


--
-- Name: exam_results fk_result_examination; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_results
    ADD CONSTRAINT fk_result_examination FOREIGN KEY (examination_id) REFERENCES public.examinations(id) ON DELETE RESTRICT;


--
-- Name: exam_results fk_result_student; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_results
    ADD CONSTRAINT fk_result_student FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: exam_results fk_result_subject; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_results
    ADD CONSTRAINT fk_result_subject FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE RESTRICT;


--
-- Name: sections fk_section_batch; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT fk_section_batch FOREIGN KEY (academic_batch_id) REFERENCES public.academic_batches(id) ON DELETE CASCADE;


--
-- Name: student_semester_results fk_semester_result_examination; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_semester_results
    ADD CONSTRAINT fk_semester_result_examination FOREIGN KEY (examination_id) REFERENCES public.examinations(id) ON DELETE RESTRICT;


--
-- Name: student_semester_results fk_semester_result_semester; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_semester_results
    ADD CONSTRAINT fk_semester_result_semester FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE RESTRICT;


--
-- Name: student_semester_results fk_semester_result_session; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_semester_results
    ADD CONSTRAINT fk_semester_result_session FOREIGN KEY (academic_session_id) REFERENCES public.academic_sessions(id) ON DELETE RESTRICT;


--
-- Name: student_semester_results fk_semester_result_student; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_semester_results
    ADD CONSTRAINT fk_semester_result_student FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: excel_uploads fk_upload_examination; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.excel_uploads
    ADD CONSTRAINT fk_upload_examination FOREIGN KEY (examination_id) REFERENCES public.examinations(id) ON DELETE SET NULL;


--
-- Name: self_service_notifications self_service_notifications_recipient_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.self_service_notifications
    ADD CONSTRAINT self_service_notifications_recipient_user_id_fkey FOREIGN KEY (recipient_user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: student_profile_audit_logs student_profile_audit_logs_changed_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_audit_logs
    ADD CONSTRAINT student_profile_audit_logs_changed_by_user_id_fkey FOREIGN KEY (changed_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: student_profile_audit_logs student_profile_audit_logs_correction_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_audit_logs
    ADD CONSTRAINT student_profile_audit_logs_correction_request_id_fkey FOREIGN KEY (correction_request_id) REFERENCES public.student_profile_correction_requests(id) ON DELETE SET NULL;


--
-- Name: student_profile_audit_logs student_profile_audit_logs_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_audit_logs
    ADD CONSTRAINT student_profile_audit_logs_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_profile_correction_requests student_profile_correction_requests_requested_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_correction_requests
    ADD CONSTRAINT student_profile_correction_requests_requested_by_user_id_fkey FOREIGN KEY (requested_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: student_profile_correction_requests student_profile_correction_requests_reviewed_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_correction_requests
    ADD CONSTRAINT student_profile_correction_requests_reviewed_by_user_id_fkey FOREIGN KEY (reviewed_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: student_profile_correction_requests student_profile_correction_requests_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile_correction_requests
    ADD CONSTRAINT student_profile_correction_requests_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: students students_current_semester_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_current_semester_id_fkey FOREIGN KEY (current_semester_id) REFERENCES public.semesters(id);


--
-- Name: users users_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--


