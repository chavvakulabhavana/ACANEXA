import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { ForcePasswordChangeModal } from '../shared/ForcePasswordChangeModal';
import { ACANEXA_BRAND } from '../../config/brand';

export const DashboardLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  // Helper to map pathname to friendly header title
  const getHeaderTitle = (): string => {
    const path = location.pathname;
    if (path.includes('/admin/dashboard')) return 'System Admin Dashboard';
    if (path.includes('/admin/faculty')) return 'Faculty Directory & CRUD';
    if (path.includes('/admin/students/upload')) return 'Student Master Spreadsheet Import';
    if (path.includes('/admin/marks/upload')) return 'Semester Result Spreadsheet Import';
    if (path.includes('/admin/subjects')) return 'Course Subject Directory';
    if (path.includes('/admin/assignments')) return 'Faculty Assignments Mapping';
    if (path.includes('/admin/analytics')) return 'Institutional Academic Analytics';
    if (path.includes('/admin/notifications')) return 'Broadcast Institutional Circulars';
    if (path.includes('/admin/students/search')) return 'Student Profile Lookup';
    if (path.includes('/admin/correction-requests')) return 'Profile Correction Requests';
    if (path.includes('/admin/faculty-submissions')) return 'Faculty Submissions Review';
    if (path.includes('/admin/student-accounts')) return 'Student Account Provisioning';
    if (path.includes('/admin/system')) return 'System Backup & Audit Logs';

    if (path.includes('/faculty/dashboard')) return 'Faculty Portal Dashboard';
    if (path.includes('/faculty/students')) return 'Assigned Students Roster';
    if (path.includes('/faculty/attendance')) return 'Daily Section Attendance Marking';
    if (path.includes('/faculty/certificates')) return 'Student Certificates Verification';
    if (path.includes('/faculty/achievements')) return 'Student Achievements Review';
    if (path.includes('/faculty/my-certificates')) return 'My Certificates';
    if (path.includes('/faculty/my-achievements')) return 'My Achievements';
    if (path.includes('/faculty/analytics')) return 'Classroom Analytics Dashboard';
    if (path.includes('/faculty/notifications')) return 'Compose Class Announcements';

    if (path.includes('/student/dashboard')) return 'Student Dashboard';
    if (path.includes('/student/profile')) return 'My Student Profile';
    if (path.includes('/student/correction-requests')) return 'Profile Correction Requests';
    if (path.includes('/student/marks')) return 'Official Academic Records';
    if (path.includes('/student/attendance')) return 'My Subject-wise Attendance';
    if (path.includes('/student/certificates')) return 'Upload Co-curricular Certificates';
    if (path.includes('/student/achievements')) return 'Upload Extra-curricular Achievements';
    if (path.includes('/student/notifications')) return 'Circulars & Announcements';

    return ACANEXA_BRAND.title;
  };

  const pageTitle = getHeaderTitle();

  useEffect(() => {
    document.title =
      pageTitle === ACANEXA_BRAND.title
        ? ACANEXA_BRAND.title
        : `${pageTitle} | ${ACANEXA_BRAND.name}`;
  }, [pageTitle]);

  return (
    <div className="flex w-full min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
      {/* Sidebar navigation */}
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      {/* Main app panel */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header onMenuClick={() => setMobileOpen(true)} title={pageTitle} />
        <main className="flex-1 p-6 md:p-8 overflow-y-auto max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
        <footer className="no-print px-6 py-4 border-t border-slate-200/70 dark:border-slate-800/80 text-center sm:flex sm:items-center sm:justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            © {new Date().getFullYear()}{' '}
            <strong className="font-semibold text-slate-700 dark:text-slate-200">
              {ACANEXA_BRAND.name}
            </strong>{' '}
            – {ACANEXA_BRAND.subtitle}
          </span>
          <span className="block sm:inline mt-1 sm:mt-0 font-medium text-primary-600 dark:text-primary-400">
            {ACANEXA_BRAND.tagline}
          </span>
        </footer>
        <ForcePasswordChangeModal />
      </div>
    </div>
  );
};
