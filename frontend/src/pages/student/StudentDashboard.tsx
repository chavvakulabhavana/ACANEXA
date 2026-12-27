import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Edit3,
  GraduationCap,
  Clock,
  BookOpen,
  Bell,
  FileEdit,
  Award,
  AlertTriangle,
  Hash,
  Building2,
} from 'lucide-react';
import { studentSelfService } from '../../services/studentSelfService.service';
import { ProfileCompletion } from '../../components/shared/ProfileCompletion';
import { LoadingScreen } from '../../components/shared/LoadingScreen';
import { Badge } from '../../components/ui/Badge';
import { formatDateTime } from '../../utils/formatters';

export const StudentDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['studentSelfDashboard'],
    queryFn: () => studentSelfService.getDashboard(),
    retry: false,
  });

  if (isLoading) return <LoadingScreen />;

  if (isError || !data) {
    return (
      <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-2">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Unable to Load Student Dashboard
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {(error as any)?.message || 'Your account may not yet be linked to a student record. Please contact the administrator.'}
        </p>
      </div>
    );
  }

  const { student, completion, metrics, notifications } = data;
  const initials = (student.name || 'ST')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const quickNav = [
    { to: '/student/profile', label: 'My Profile', icon: <User className="w-4 h-4" /> },
    { to: '/student/profile?edit=1', label: 'Edit Profile', icon: <Edit3 className="w-4 h-4" /> },
    { to: '/student/marks', label: 'Exam Results', icon: <GraduationCap className="w-4 h-4" /> },
    { to: '/student/attendance', label: 'Attendance', icon: <Clock className="w-4 h-4" /> },
    { to: '/student/correction-requests', label: 'Correction Requests', icon: <FileEdit className="w-4 h-4" />, badge: metrics.pendingCorrectionRequests },
    { to: '/student/notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" /> },
  ];

  const kpis = [
    {
      label: 'Attendance %',
      value: metrics.attendancePercentage != null ? `${metrics.attendancePercentage}%` : 'Not Available',
      sub: metrics.attendanceTotal > 0 ? `${metrics.attendancePresent} / ${metrics.attendanceTotal} classes` : 'No classes recorded',
      icon: <Clock className="w-4 h-4 text-sky-500" />,
      warn: metrics.attendancePercentage != null && metrics.attendancePercentage < 75,
    },
    {
      label: 'Current CGPA',
      value: metrics.currentCgpa != null ? metrics.currentCgpa.toFixed(2) : 'Not Available',
      sub: 'Verified cumulative GPA',
      icon: <Award className="w-4 h-4 text-primary-500" />,
      warn: false,
    },
    {
      label: 'Latest SGPA',
      value: metrics.latestSgpa != null ? metrics.latestSgpa.toFixed(2) : 'Not Available',
      sub: 'Most recent semester',
      icon: <GraduationCap className="w-4 h-4 text-emerald-500" />,
      warn: false,
    },
    {
      label: 'Credits Earned',
      value: metrics.totalCreditsEarned != null ? String(metrics.totalCreditsEarned) : 'Not Available',
      sub: 'Cumulative earned credits',
      icon: <BookOpen className="w-4 h-4 text-purple-500" />,
      warn: false,
    },
    {
      label: 'Active Backlogs',
      value: metrics.activeBacklogs != null ? String(metrics.activeBacklogs) : 'Not Available',
      sub: metrics.totalSubjectsRecorded > 0 ? `Across ${metrics.totalSubjectsRecorded} subject(s)` : 'No results uploaded',
      icon: <AlertTriangle className={`w-4 h-4 ${(metrics.activeBacklogs || 0) > 0 ? 'text-rose-500' : 'text-emerald-500'}`} />,
      warn: (metrics.activeBacklogs || 0) > 0,
    },
  ];

  return (
    <div className="space-y-6 text-left">
      {/* Welcome Banner */}
      <div className="p-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col md:flex-row md:items-center gap-5">
        {student.photoUrl ? (
          <img
            src={student.photoUrl}
            alt={student.name}
            className="w-20 h-20 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />
        ) : (
          <div className="w-20 h-20 rounded-2xl bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 flex items-center justify-center font-bold text-2xl shrink-0">
            {initials}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-600 dark:text-primary-400">
            AcaNexa • Student Self-Service Portal
          </p>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 truncate">
            Welcome back, {student.name}
          </h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1 font-mono font-semibold text-primary-600 dark:text-primary-400">
              <Hash className="w-3.5 h-3.5" /> {student.hallTicketNumber}
            </span>
            <span className="inline-flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" />
              {student.branch || student.departmentName || 'Department Not Set'}
            </span>
            {student.batchName && <span>Batch: {student.batchName}</span>}
            {student.sectionName && <span>Section: {student.sectionName}</span>}
            {student.currentSemesterName && <span>{student.currentSemesterName}</span>}
          </div>
        </div>
      </div>

      {/* Profile Completion Indicator */}
      <ProfileCompletion
        completion={completion}
        onCompleteClick={() => navigate('/student/profile?edit=1')}
      />

      {/* 5 Academic KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className={`p-4 rounded-2xl border bg-white dark:bg-slate-900 shadow-sm ${
              k.warn ? 'border-rose-300 dark:border-rose-800' : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {k.label}
              </p>
              {k.icon}
            </div>
            <p className="text-xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
              {k.value}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Quick Navigation + Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
            Quick Navigation
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {quickNav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex flex-col items-start gap-2 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-primary-400 hover:bg-primary-50/50 dark:hover:bg-primary-950/25 transition-colors text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <div className="flex items-center justify-between w-full text-primary-600 dark:text-primary-400">
                  {item.icon}
                  {item.badge ? <Badge variant="warning">{item.badge}</Badge> : null}
                </div>
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-primary-500" /> Recent Updates &amp; Notifications
            </h3>
            <Link to="/student/notifications" className="text-[11px] font-semibold text-primary-600 dark:text-primary-400 hover:underline">
              View All
            </Link>
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              No updates or notifications yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {notifications.map((n) => (
                <div key={n.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                    <span className="text-[10px] text-slate-400 shrink-0">{formatDateTime(n.createdAt)}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
