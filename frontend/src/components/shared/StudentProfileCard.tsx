import React from 'react';
import { User, Mail, Phone, Calendar, Hash, ShieldCheck, Building2 } from 'lucide-react';
import { formatDisplayDate } from '../../utils/formatters';
import type { Student } from '../../types/student.types';

interface StudentProfileCardProps {
  student: Student;
}

export const StudentProfileCard: React.FC<StudentProfileCardProps> = ({ student }) => {
  const s: any = student;
  const displayName = student.name || s.fullName || 'Student';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p: string) => p[0])
    .join('')
    .toUpperCase() || 'ST';
  const departmentName = student.department || s.departmentName || s.departmentCode || 'Not Available';
  const sectionName = student.section || s.sectionName || 'Not Available';
  const batchDisplay = s.batchName || (student.year ? `Year ${student.year}` : '');
  const formattedDob = formatDisplayDate(student.dateOfBirth);
  const aadhaarDisplay = s.aadhaarMasked || (student.aadhaarNumber ? `XXXX-XXXX-${student.aadhaarNumber.slice(-4)}` : null);
  const abcDisplay = s.abcIdMasked || (student.abcId ? `XXXX-${String(student.abcId).slice(-4)}` : null);

  return (
    <div
      className="print-card w-full rounded-2xl border p-6 shadow-sm text-left"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border-primary)',
      }}
    >
      <div className="flex flex-col md:flex-row items-center md:items-start gap-5">
        {s.photoUrl ? (
          <img
            src={s.photoUrl}
            alt={displayName}
            className="w-20 h-20 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />
        ) : (
          <div className="w-20 h-20 rounded-2xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center font-bold text-2xl border border-primary-500/20 shrink-0">
            {initials}
          </div>
        )}

        <div className="flex-1 w-full min-w-0">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="text-center md:text-left">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                {displayName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center md:justify-start gap-1.5 mt-1 flex-wrap">
                <Building2 className="w-3.5 h-3.5" />
                <span>{departmentName}</span>
                <span>•</span>
                <span>Section {sectionName}</span>
                {batchDisplay && (
                  <>
                    <span>•</span>
                    <span>{batchDisplay}</span>
                  </>
                )}
              </p>
            </div>
            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 text-xs font-mono font-bold rounded-full border border-primary-200 dark:border-primary-800/50 uppercase">
                <Hash className="w-3.5 h-3.5" />
                {student.hallTicketNumber}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <Mail className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold tracking-wide">Email</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{student.email || 'Not Available'}</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" />
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold tracking-wide">Phone</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{student.mobile || s.phoneNumber || 'Not Available'}</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold tracking-wide">Date of Birth</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{formattedDob || 'Not Available'}</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <User className="w-4 h-4 text-slate-400 shrink-0" />
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold tracking-wide">Father's Name</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{student.fatherName || 'Not Available'}</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <User className="w-4 h-4 text-slate-400 shrink-0" />
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold tracking-wide">Mother's Name</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{student.motherName || 'Not Available'}</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
              <div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold tracking-wide">Aadhaar / ABC ID</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {aadhaarDisplay || 'Not Available'}
                  {abcDisplay ? ` / ${abcDisplay}` : ''}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
