import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { AcaNexaLogo } from '../components/shared/AcaNexaLogo';
import { ACANEXA_BRAND } from '../config/brand';

export const NotFoundPage: React.FC = () => {
  const { user, isAuthenticated } = useAuthStore();

  const homePath =
    isAuthenticated && user
      ? user.role === 'admin'
        ? '/admin/dashboard'
        : user.role === 'faculty'
        ? '/faculty/dashboard'
        : '/student/dashboard'
      : '/login';

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-violet-600/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 md:p-10 shadow-2xl text-center space-y-6">
        <div className="flex justify-center">
          <AcaNexaLogo variant="auto" size="md" showTagline />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 mx-auto">
            <Compass className="w-7 h-7" />
          </div>
          <p className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white pt-1">
            404
          </p>
          <h1 className="text-base font-bold text-slate-800 dark:text-slate-100">
            Page Not Found
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            The page you are looking for doesn’t exist or may have been moved.
          </p>
        </div>

        <Link
          to={homePath}
          className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold shadow-md shadow-primary-600/20 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          {isAuthenticated ? 'Return to Dashboard' : 'Back to Sign In'}
        </Link>

        <p className="text-[10px] text-slate-400 dark:text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
          {ACANEXA_BRAND.title}
        </p>
      </div>
    </div>
  );
};
