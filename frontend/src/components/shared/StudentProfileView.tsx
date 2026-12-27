import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  User,
  Mail,
  Phone,
  Calendar,
  Hash,
  Building2,
  GraduationCap,
  BookOpen,
  Clock,
  FileText,
  Printer,
  Eye,
  EyeOff,
  Award,
  AlertCircle,
  MapPin,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  XCircle,
  Edit3,
  History,
} from 'lucide-react';
import { api } from '../../services/api';
import { resultsService } from '../../services/results.service';
import type { StudentProfileData } from '../../services/students.service';
import { useAuthStore } from '../../store/authStore';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { AdminAcademicEditForm } from './AdminAcademicEditForm';
import { AcaNexaLogo } from './AcaNexaLogo';
import { ACANEXA_BRAND } from '../../config/brand';
import { formatDateTime, formatDisplayDate, formatPercentage } from '../../utils/formatters';

interface StudentProfileViewProps {
  student: StudentProfileData;
  onBack?: () => void;
  backLabel?: string;
}

const FieldItem: React.FC<{
  label: string;
  value?: string | number | null;
  mono?: boolean;
  icon?: React.ReactNode;
}> = ({ label, value, mono = false, icon }) => {
  const isEmpty = value === null || value === undefined || String(value).trim() === '';
  return (
    <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1">
        {icon}
        {label}
      </p>
      <p
        className={`text-sm font-semibold break-words ${mono ? 'font-mono' : ''} ${
          isEmpty ? 'text-slate-400 dark:text-slate-500 italic font-normal' : 'text-slate-900 dark:text-slate-100'
        }`}
      >
        {isEmpty ? 'Not Available' : String(value)}
      </p>
    </div>
  );
};

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({
  student,
  onBack,
  backLabel = 'Back to Directory',
}) => {
  const role = useAuthStore((s) => s.user?.role);
  const isAdmin = role === 'admin';
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [showSensitive, setShowSensitive] = useState(false);
  const [isEditingAcademic, setIsEditingAcademic] = useState(false);

  const { data: adminAuditLogs = [], refetch: refetchAuditLogs } = useQuery({
    queryKey: ['adminStudentAuditLogs', student.id],
    queryFn: async () => {
      const res: any = await api.get(`/admin/students/${encodeURIComponent(student.id)}/audit-logs`);
      return res.data || [];
    },
    enabled: isAdmin && activeTab === 'academic',
  });

  const { data: resultsData, isLoading: isResultsLoading } = useQuery({
    queryKey: ['studentProfileResults', student.hallTicketNumber],
    queryFn: () => resultsService.getStudentResults(student.hallTicketNumber),
    enabled: Boolean(student.hallTicketNumber),
    retry: false,
  });

  const semesters: any[] = useMemo(() => {
    if (!resultsData) return [];
    if (Array.isArray((resultsData as any).semesters)) return (resultsData as any).semesters;
    if (Array.isArray((resultsData as any).resultsBySemester)) return (resultsData as any).resultsBySemester;
    return [];
  }, [resultsData]);

  const flatSummary = useMemo(() => {
    let totalSubjects = 0;
    let passedSubjects = 0;
    let backlogs = 0;
    let latestSgpa: number | null = null;
    let latestCgpa: number | null = null;
    let earnedCredits = 0;

    for (const sem of semesters) {
      const subjects = sem.subjects || sem.results || [];
      for (const subj of subjects) {
        totalSubjects++;
        const status = String(subj.resultStatus || subj.result || '').toUpperCase();
        if (status === 'PASS') {
          passedSubjects++;
          if (subj.credits != null) earnedCredits += Number(subj.credits);
        } else if (status === 'FAIL' || status === 'AB' || status === 'ABSENT') {
          backlogs++;
        }
      }
      if (sem.sgpa != null) latestSgpa = Number(sem.sgpa);
      if (sem.cgpa != null) latestCgpa = Number(sem.cgpa);
      else if (sem.summary?.cgpa != null) latestCgpa = Number(sem.summary.cgpa);
      if (sem.summary?.sgpa != null) latestSgpa = Number(sem.summary.sgpa);
      if (sem.summary?.earnedCredits != null) earnedCredits = Math.max(earnedCredits, Number(sem.summary.earnedCredits));
    }

    const overallCgpa = (resultsData as any)?.cgpa ?? latestCgpa;
    const totalCredits = (resultsData as any)?.totalEarnedCredits ?? (earnedCredits > 0 ? earnedCredits : null);
    return { totalSubjects, passedSubjects, backlogs, latestSgpa, overallCgpa, totalCredits };
  }, [resultsData, semesters]);

  const initials = (student.name || 'ST')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const statusText = student.enrollmentStatus || student.academicStatus || 'ACTIVE';
  const statusVariant: 'success' | 'info' | 'danger' | 'warning' =
    statusText === 'ACTIVE' ? 'success' : statusText === 'GRADUATED' ? 'info' : statusText === 'SUSPENDED' ? 'danger' : 'warning';

  const attendance = student.attendanceSummary;
  const extraEntries = Object.entries(student.extraData || {}).filter(([, v]) => String(v ?? '').trim() !== '');

  const tabs = [
    { id: 'overview', label: 'Overview', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'personal', label: 'Personal Details', icon: <User className="w-4 h-4" /> },
    { id: 'academic', label: 'Academic Details', icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'attendance', label: 'Attendance', icon: <Clock className="w-4 h-4" /> },
    { id: 'exams', label: 'Examination Records', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'documents', label: `Additional Info${extraEntries.length ? ` (${extraEntries.length})` : ''}`, icon: <FileText className="w-4 h-4" /> },
  ];

  const aadhaarDisplay = isAdmin && showSensitive ? student.aadhaarNumber : student.aadhaarMasked;
  const abcDisplay = isAdmin && showSensitive ? student.abcId : student.abcIdMasked;

  return (
    <div className="space-y-5 text-left">
      {/* Print / PDF Official Letterhead */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-indigo-600 pb-3 mb-4">
        <AcaNexaLogo variant="light" size="md" showTagline />
        <div className="text-right text-[10px] text-slate-600">
          <p className="font-bold text-slate-900">{ACANEXA_BRAND.subtitle}</p>
          <p>Official Student Profile Report • Printed {new Date().toLocaleDateString()}</p>
        </div>
      </div>

      {/* Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        {onBack ? (
          <Button variant="ghost" size="sm" onClick={onBack}>
            ← {backLabel}
          </Button>
        ) : (
          <div />
        )}
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="w-4 h-4 mr-1.5" /> Print / Save PDF
          </Button>
        </div>
      </div>

      {/* Professional Header Card */}
      <div className="print-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center gap-5">
          {student.photoUrl ? (
            <img
              src={student.photoUrl}
              alt={student.name}
              className="w-20 h-20 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 flex items-center justify-center text-2xl font-bold shrink-0">
              {initials}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white truncate">{student.name}</h2>
              <Badge variant={statusVariant}>{statusText}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-950/40 px-2.5 py-0.5 rounded-full border border-primary-200/70 dark:border-primary-800/50">
                <Hash className="w-3.5 h-3.5" /> {student.hallTicketNumber}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                {student.departmentName || student.branch || 'Department Not Available'}
              </span>
              <span>Program: {student.programCode || student.programName || 'Not Available'}</span>
              <span>Batch: {student.batchName || 'Not Available'}</span>
              <span>Section: {student.sectionName || 'Not Available'}</span>
              {student.currentSemesterName && <span>Semester: {student.currentSemesterName}</span>}
            </div>
          </div>
        </div>

        {/* KPI Summary Strip (strictly verified DB values or Not Available) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-100 dark:border-slate-800">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">CGPA</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {flatSummary.overallCgpa != null ? Number(flatSummary.overallCgpa).toFixed(2) : 'Not Available'}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Attendance</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {attendance && attendance.percentage != null ? `${attendance.percentage}%` : 'Not Available'}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Credits Earned</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {flatSummary.totalCredits != null ? flatSummary.totalCredits : 'Not Available'}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Active Backlogs</p>
            <p className={`text-lg font-bold mt-0.5 tabular-nums ${flatSummary.backlogs > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
              {flatSummary.totalSubjects > 0 ? flatSummary.backlogs : 'Not Available'}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="no-print flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-xl whitespace-nowrap transition-colors border-b-2 ${
                active
                  ? 'border-primary-600 text-primary-600 dark:text-primary-400 bg-primary-50/60 dark:bg-primary-950/30'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content Panel */}
      <div className="print-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Quick Contact & Identity</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <FieldItem label="Email Address" value={student.email} icon={<Mail className="w-3.5 h-3.5" />} />
                <FieldItem label="Mobile Number" value={student.phoneNumber} icon={<Phone className="w-3.5 h-3.5" />} />
                <FieldItem label="Date of Birth" value={formatDisplayDate(student.dateOfBirth)} icon={<Calendar className="w-3.5 h-3.5" />} />
                <FieldItem label="Gender" value={student.gender} icon={<User className="w-3.5 h-3.5" />} />
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Academic Snapshot</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <FieldItem label="Department / Branch" value={student.branch || student.departmentName} />
                <FieldItem label="Program" value={student.programName || student.programCode} />
                <FieldItem label="Academic Batch" value={student.batchName} />
                <FieldItem label="Section" value={student.sectionName} />
                <FieldItem label="Admission Year" value={student.admissionYear || student.batchStartYear} />
                <FieldItem label="SSC / 10th %" value={formatPercentage(student.sscPercentage)} />
                <FieldItem label="Inter / 12th %" value={formatPercentage(student.interPercentage)} />
                <FieldItem label="Latest SGPA" value={flatSummary.latestSgpa != null ? flatSummary.latestSgpa.toFixed(2) : null} />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'personal' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Personal & Family Information</h3>
              {isAdmin && (student.aadhaarNumber || student.abcId) && (
                <button
                  type="button"
                  onClick={() => setShowSensitive((v) => !v)}
                  className="no-print inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline"
                >
                  {showSensitive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {showSensitive ? 'Hide Sensitive IDs' : 'Reveal Sensitive IDs'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <FieldItem label="Full Name" value={student.name} />
              <FieldItem label="Date of Birth" value={formatDisplayDate(student.dateOfBirth)} icon={<Calendar className="w-3.5 h-3.5" />} />
              <FieldItem label="Gender" value={student.gender} />
              <FieldItem label="Email Address" value={student.email} icon={<Mail className="w-3.5 h-3.5" />} />
              <FieldItem label="Student Mobile" value={student.phoneNumber} icon={<Phone className="w-3.5 h-3.5" />} />
              <FieldItem label="Blood Group" value={student.bloodGroup} />
              <FieldItem label="Father's Name" value={student.fatherName} />
              <FieldItem label="Mother's Name" value={student.motherName} />
              <FieldItem label="Parent / Guardian Mobile" value={student.parentPhone} icon={<Phone className="w-3.5 h-3.5" />} />
              <FieldItem label="Category" value={student.category} />
              <FieldItem label="Religion" value={student.religion} />
              <FieldItem label="Caste / Sub-Caste" value={student.caste} />
              <FieldItem label="Nationality" value={student.nationality} />
              <FieldItem label="Aadhaar Number" value={aadhaarDisplay} mono icon={<ShieldCheck className="w-3.5 h-3.5" />} />
              <FieldItem label="ABC / APAAR ID" value={abcDisplay} mono icon={<ShieldCheck className="w-3.5 h-3.5" />} />
            </div>

            <div>
              <FieldItem label="Residential / Permanent Address" value={student.address} icon={<MapPin className="w-3.5 h-3.5" />} />
            </div>

            {!isAdmin && (student.aadhaarMasked || student.abcIdMasked) && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                Sensitive identifiers are masked based on your role permissions.
              </p>
            )}
          </div>
        )}

        {activeTab === 'academic' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isEditingAcademic ? 'Edit Academic Details' : 'Academic & Enrollment Details'}
              </h3>
              {isAdmin && !isEditingAcademic && (
                <Button
                  variant="primary"
                  size="sm"
                  className="no-print"
                  onClick={() => setIsEditingAcademic(true)}
                >
                  <Edit3 className="w-3.5 h-3.5 mr-1.5" /> Edit Academic Details
                </Button>
              )}
            </div>

            {isAdmin && isEditingAcademic ? (
              <AdminAcademicEditForm
                student={student}
                onCancel={() => setIsEditingAcademic(false)}
                onSaved={() => {
                  setIsEditingAcademic(false);
                  qc.invalidateQueries({ queryKey: ['studentDetailProfile'] });
                  qc.invalidateQueries({ queryKey: ['studentsDirectory'] });
                  qc.invalidateQueries({ queryKey: ['assignedStudentProfile'] });
                  refetchAuditLogs();
                }}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <FieldItem label="Hall Ticket Number" value={student.hallTicketNumber} mono />
                <FieldItem label="Admission Number" value={student.admissionNumber} mono />
                <FieldItem label="Admission Year" value={student.admissionYear || student.batchStartYear} />
                <FieldItem label="Admission Type / Quota" value={student.admissionType} />
                <FieldItem label="Department" value={student.departmentName ? `${student.departmentName} (${student.departmentCode})` : student.departmentCode} />
                <FieldItem label="Branch" value={student.branch} />
                <FieldItem label="Program" value={student.programName ? `${student.programName} (${student.programCode})` : student.programCode} />
                <FieldItem label="Degree / Duration" value={student.degree ? `${student.degree}${student.durationYears ? ` (${student.durationYears} yrs)` : ''}` : null} />
                <FieldItem label="Academic Batch" value={student.batchName} />
                <FieldItem label="Section" value={student.sectionName} />
                <FieldItem label="Current Semester" value={student.currentSemesterName} />
                <FieldItem label="Current Year" value={student.year ? `Year ${student.year}` : null} />
                <FieldItem label="Enrollment Status" value={statusText} />
                <FieldItem label="Joined Date" value={formatDisplayDate(student.joinedDate)} />
                <FieldItem label="Academic Category" value={student.category} />
                <FieldItem label="SSC / 10th Percentage" value={formatPercentage(student.sscPercentage)} />
                <FieldItem label="Inter / 12th / Diploma %" value={formatPercentage(student.interPercentage)} />
                <FieldItem label="Previous Qualification %" value={formatPercentage(student.previousPercentage)} />
                <FieldItem label="Active Backlogs" value={flatSummary.totalSubjects > 0 ? flatSummary.backlogs : null} />
              </div>
            )}

            {/* Admin-only Academic Change History */}
            {isAdmin && !isEditingAcademic && (
              <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-primary-500" /> Academic &amp; Profile Change History
                </h4>
                {adminAuditLogs.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No modifications recorded for this student yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 uppercase text-[10px]">
                        <tr>
                          <th className="px-3 py-2.5">Field</th>
                          <th className="px-3 py-2.5">Previous</th>
                          <th className="px-3 py-2.5">New Value</th>
                          <th className="px-3 py-2.5">Changed By</th>
                          <th className="px-3 py-2.5">Reason</th>
                          <th className="px-3 py-2.5">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {adminAuditLogs.map((log: any) => (
                          <tr key={log.id}>
                            <td className="px-3 py-2 font-mono font-semibold text-slate-800 dark:text-slate-200">{log.fieldName}</td>
                            <td className="px-3 py-2 text-slate-400">{log.oldValue || '—'}</td>
                            <td className="px-3 py-2 text-emerald-600 dark:text-emerald-400 font-semibold">{log.newValue || '—'}</td>
                            <td className="px-3 py-2">
                              <Badge variant={log.changeSource === 'ADMIN_UPDATE' ? 'info' : 'neutral'}>
                                {log.changedByRole} ({log.changedByName || 'system'})
                              </Badge>
                            </td>
                            <td className="px-3 py-2 text-slate-500 dark:text-slate-400">{log.reason || '—'}</td>
                            <td className="px-3 py-2 text-slate-500 dark:text-slate-400 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'attendance' && (
          <div className="space-y-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Attendance Summary</h3>
            {!attendance || attendance.total === 0 ? (
              <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                <Clock className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No attendance records available yet</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Attendance marked by faculty or imported via Excel will appear here automatically.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <FieldItem label="Total Classes" value={attendance.total} />
                  <FieldItem label="Present / Late" value={attendance.present} />
                  <FieldItem label="Absent" value={attendance.absent} />
                  <FieldItem label="Excused" value={attendance.excused} />
                  <FieldItem label="Overall %" value={attendance.percentage != null ? `${attendance.percentage}%` : null} />
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-4 py-3">Subject Code</th>
                        <th className="px-4 py-3">Subject Name</th>
                        <th className="px-4 py-3 text-right">Attended</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3 text-right">Percentage</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {attendance.subjectWise.map((sub) => (
                        <tr key={sub.subjectId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3 font-mono font-semibold text-primary-600 dark:text-primary-400">{sub.subjectCode}</td>
                          <td className="px-4 py-3 text-slate-800 dark:text-slate-200">{sub.subjectName}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{sub.present}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{sub.total}</td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums">{sub.percentage}%</td>
                          <td className="px-4 py-3">
                            <Badge variant={sub.percentage >= 75 ? 'success' : sub.percentage >= 65 ? 'warning' : 'danger'}>
                              {sub.percentage >= 75 ? 'Good' : sub.percentage >= 65 ? 'Watch' : 'Shortage'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'exams' && (
          <div className="space-y-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Semester-wise Examination Records</h3>
            {isResultsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                ))}
              </div>
            ) : semesters.length === 0 ? (
              <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                <Award className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No examination records found</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Uploaded marks and results for this student will appear here grouped by semester.
                </p>
              </div>
            ) : (
              semesters.map((sem, idx) => {
                const subjects = sem.subjects || sem.results || [];
                const semLabel = sem.semesterName || `Semester ${sem.semesterNumber ?? idx + 1}`;
                const sgpa = sem.sgpa ?? sem.summary?.sgpa;
                const cgpa = sem.cgpa ?? sem.summary?.cgpa;
                return (
                  <div key={`${semLabel}-${idx}`} className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                        <Award className="w-4 h-4 text-primary-500" />
                        {semLabel}
                        {sem.examName && <span className="text-slate-400 font-normal">• {sem.examName}</span>}
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        {sgpa != null && <Badge variant="info">SGPA: {Number(sgpa).toFixed(2)}</Badge>}
                        {cgpa != null && <Badge variant="neutral">CGPA: {Number(cgpa).toFixed(2)}</Badge>}
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50/60 dark:bg-slate-900 text-slate-500 dark:text-slate-400 uppercase text-[10px] tracking-wider">
                          <tr>
                            <th className="px-4 py-2.5">Code</th>
                            <th className="px-4 py-2.5">Subject Name</th>
                            <th className="px-4 py-2.5 text-right">Internal</th>
                            <th className="px-4 py-2.5 text-right">External</th>
                            <th className="px-4 py-2.5 text-right">Total</th>
                            <th className="px-4 py-2.5 text-center">Grade</th>
                            <th className="px-4 py-2.5 text-right">Credits</th>
                            <th className="px-4 py-2.5 text-center">Result</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {subjects.map((subj: any, sIdx: number) => {
                            const status = String(subj.resultStatus || subj.result || 'N/A').toUpperCase();
                            const pass = status === 'PASS';
                            return (
                              <tr key={`${subj.subjectCode}-${sIdx}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                <td className="px-4 py-2.5 font-mono font-semibold text-primary-600 dark:text-primary-400">{subj.subjectCode}</td>
                                <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200">{subj.subjectName || subj.subjectCode}</td>
                                <td className="px-4 py-2.5 text-right tabular-nums">{subj.internalMarks ?? '—'}</td>
                                <td className="px-4 py-2.5 text-right tabular-nums">{subj.externalMarks ?? '—'}</td>
                                <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{subj.totalMarks ?? '—'}</td>
                                <td className="px-4 py-2.5 text-center font-bold">{subj.grade || '—'}</td>
                                <td className="px-4 py-2.5 text-right tabular-nums">{subj.credits ?? '—'}</td>
                                <td className="px-4 py-2.5 text-center">
                                  <Badge variant={pass ? 'success' : status === 'N/A' ? 'neutral' : 'danger'}>
                                    <span className="inline-flex items-center gap-1">
                                      {pass ? <CheckCircle2 className="w-3 h-3" /> : status !== 'N/A' ? <XCircle className="w-3 h-3" /> : null}
                                      {status}
                                    </span>
                                  </Badge>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="space-y-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Additional Imported Information</h3>
            {extraEntries.length === 0 ? (
              <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                <AlertCircle className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No additional columns imported yet</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                  When uploading Excel files with custom columns mapped to &ldquo;Keep as Extra Info&rdquo;, those fields are automatically preserved and displayed here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {extraEntries.map(([key, value]) => (
                  <FieldItem key={key} label={key} value={value} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
