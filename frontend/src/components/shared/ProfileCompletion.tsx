import React from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import type { ProfileCompletionInfo } from '../../services/studentSelfService.service';

interface ProfileCompletionProps {
  completion: ProfileCompletionInfo;
  onCompleteClick?: () => void;
}

export const ProfileCompletion: React.FC<ProfileCompletionProps> = ({
  completion,
  onCompleteClick,
}) => {
  const { percentage, completedCount, totalCount, missingFields } = completion;
  const isComplete = percentage >= 100;
  const barColor =
    percentage >= 85
      ? 'bg-emerald-500'
      : percentage >= 55
        ? 'bg-primary-500'
        : 'bg-amber-500';

  return (
    <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isComplete ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          ) : (
            <AlertCircle className="w-4 h-4 text-amber-500" />
          )}
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Profile Completion
          </h4>
        </div>
        <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
          {percentage}%{' '}
          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
            ({completedCount}/{totalCount})
          </span>
        </span>
      </div>

      <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
        />
      </div>

      {missingFields.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Missing:</span>
            {missingFields.slice(0, 5).map((f) => (
              <span
                key={f}
                className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40"
              >
                {f}
              </span>
            ))}
            {missingFields.length > 5 && (
              <span className="text-[10px] text-slate-500">+{missingFields.length - 5} more</span>
            )}
          </div>
          {onCompleteClick && (
            <button
              type="button"
              onClick={onCompleteClick}
              className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline"
            >
              Complete now →
            </button>
          )}
        </div>
      ) : (
        <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
          Your student profile is 100% complete!
        </p>
      )}
    </div>
  );
};
