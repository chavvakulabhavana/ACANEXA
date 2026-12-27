import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Save, X, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../services/api';
import { academicService } from '../../services/academic.service';
import type { StudentProfileData } from '../../services/students.service';
import { Button } from '../ui/Button';

interface AdminAcademicEditFormProps {
  student: StudentProfileData;
  onSaved: (updated: StudentProfileData) => void;
  onCancel: () => void;
}

export const AdminAcademicEditForm: React.FC<AdminAcademicEditFormProps> = ({
  student,
  onSaved,
  onCancel,
}) => {
  const [hallTicketNumber, setHallTicketNumber] = useState(student.hallTicketNumber || '');
  const [admissionNumber, setAdmissionNumber] = useState(student.admissionNumber || '');
  const [admissionYear, setAdmissionYear] = useState(student.admissionYear ? String(student.admissionYear) : '');
  const [admissionType, setAdmissionType] = useState(student.admissionType || '');
  const [joinedDate, setJoinedDate] = useState(student.joinedDate ? String(student.joinedDate).slice(0, 10) : '');

  const [departmentId, setDepartmentId] = useState(student.departmentId ? String(student.departmentId) : '');
  const [programId, setProgramId] = useState(student.programId ? String(student.programId) : '');
  const [batchId, setBatchId] = useState(student.batchId ? String(student.batchId) : '');
  const [sectionId, setSectionId] = useState(student.sectionId ? String(student.sectionId) : '');
  const [currentSemesterId, setCurrentSemesterId] = useState(student.currentSemesterId ? String(student.currentSemesterId) : '');
  const [branch, setBranch] = useState(student.branch || '');
  const [year, setYear] = useState(student.year ? String(student.year) : '');
  const [enrollmentStatus, setEnrollmentStatus] = useState<'ACTIVE' | 'INACTIVE' | 'GRADUATED' | 'SUSPENDED'>(
    (['ACTIVE', 'INACTIVE', 'GRADUATED', 'SUSPENDED'].includes(String(student.enrollmentStatus || '').toUpperCase())
      ? String(student.enrollmentStatus).toUpperCase()
      : 'ACTIVE') as 'ACTIVE' | 'INACTIVE' | 'GRADUATED' | 'SUSPENDED'
  );

  const [sscPercentage, setSscPercentage] = useState(student.sscPercentage != null ? String(student.sscPercentage) : '');
  const [interPercentage, setInterPercentage] = useState(student.interPercentage != null ? String(student.interPercentage) : '');
  const [previousPercentage, setPreviousPercentage] = useState(student.previousPercentage != null ? String(student.previousPercentage) : '');
  const [category, setCategory] = useState(student.category || '');
  const [reason, setReason] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Master data dropdowns from PostgreSQL
  const { data: departments = [] } = useQuery({
    queryKey: ['academicDepartments'],
    queryFn: () => academicService.getDepartments(),
  });
  const { data: programs = [] } = useQuery({
    queryKey: ['academicPrograms', departmentId],
    queryFn: () => academicService.getPrograms(departmentId || undefined),
  });
  const { data: batches = [] } = useQuery({
    queryKey: ['academicBatches', programId],
    queryFn: () => academicService.getBatches(programId || undefined),
  });
  const { data: sections = [] } = useQuery({
    queryKey: ['academicSections', batchId],
    queryFn: () => academicService.getSections(batchId || undefined),
  });
  const { data: semesters = [] } = useQuery({
    queryKey: ['academicSemesters'],
    queryFn: () => academicService.getSemesters(),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const htChanged = hallTicketNumber.trim().toUpperCase() !== student.hallTicketNumber.toUpperCase();
    const batchChanged = (batchId || '') !== (student.batchId ? String(student.batchId) : '');
    if (htChanged || batchChanged) {
      const ok = window.confirm(
        'You are modifying a critical academic identifier (Hall Ticket Number or Academic Batch). Continue and log this change in the audit trail?'
      );
      if (!ok) return;
    }

    const payload: Record<string, any> = {
      hallTicketNumber: hallTicketNumber.trim().toUpperCase(),
      admissionNumber: admissionNumber.trim() || null,
      admissionYear: admissionYear.trim() ? Number(admissionYear) : null,
      admissionType: admissionType.trim() || null,
      joinedDate: joinedDate.trim() || null,
      branch: branch.trim() || null,
      year: year.trim() ? Number(year) : null,
      enrollmentStatus,
      sscPercentage: sscPercentage.trim() !== '' ? Number(sscPercentage) : null,
      interPercentage: interPercentage.trim() !== '' ? Number(interPercentage) : null,
      previousPercentage: previousPercentage.trim() !== '' ? Number(previousPercentage) : null,
      category: category.trim() || null,
      reason: reason.trim() || undefined,
    };

    if (departmentId) payload.departmentId = Number(departmentId);
    if (programId) payload.programId = Number(programId);
    if (batchId) payload.batchId = Number(batchId);
    if (sectionId) payload.sectionId = Number(sectionId);
    if (currentSemesterId) payload.currentSemesterId = Number(currentSemesterId);

    try {
      setIsSaving(true);
      const res: any = await api.put(
        `/admin/students/${encodeURIComponent(student.id)}/academic-details`,
        payload
      );
      const updatedCount = res?.data?.updatedFieldsCount ?? 0;
      toast.success(
        updatedCount > 0
          ? `Saved ${updatedCount} academic update(s) to PostgreSQL.`
          : 'No academic fields were changed.'
      );
      onSaved(res?.data?.student || student);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save academic details.');
    } finally {
      setIsSaving(false);
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-primary-500';
  const labelCls = 'block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1';

  return (
    <form onSubmit={handleSubmit} className="space-y-5 text-left">
      <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          Examination marks, SGPA, CGPA, credits, and calculated backlogs are protected and cannot be modified here. All changes below are recorded in the permanent audit trail.
        </span>
      </div>

      {/* Admission Information */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Admission Information
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Hall Ticket Number *</label>
            <input type="text" required value={hallTicketNumber} onChange={(e) => setHallTicketNumber(e.target.value)} className={`${inputCls} font-mono`} />
          </div>
          <div>
            <label className={labelCls}>Admission Number</label>
            <input type="text" value={admissionNumber} onChange={(e) => setAdmissionNumber(e.target.value)} className={`${inputCls} font-mono`} />
          </div>
          <div>
            <label className={labelCls}>Admission Year</label>
            <input type="number" min={1990} max={2100} value={admissionYear} onChange={(e) => setAdmissionYear(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Admission Type / Quota</label>
            <input type="text" placeholder="e.g., Convener / Management / Lateral" value={admissionType} onChange={(e) => setAdmissionType(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Joined Date</label>
            <input type="date" value={joinedDate} onChange={(e) => setJoinedDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Academic Category</label>
            <input type="text" placeholder="e.g., OC / BC / SC / ST" value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls} />
          </div>
        </div>
      </div>

      {/* Academic Hierarchy */}
      <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Academic Hierarchy &amp; Enrollment
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Department</label>
            <select
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setProgramId('');
                setBatchId('');
                setSectionId('');
              }}
              className={inputCls}
            >
              <option value="">Select Department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.departmentCode} — {d.departmentName}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Program</label>
            <select
              value={programId}
              onChange={(e) => {
                setProgramId(e.target.value);
                setBatchId('');
                setSectionId('');
              }}
              className={inputCls}
            >
              <option value="">Select Program</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>{p.programCode} — {p.programName}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Academic Batch</label>
            <select
              value={batchId}
              onChange={(e) => {
                setBatchId(e.target.value);
                setSectionId('');
              }}
              className={inputCls}
            >
              <option value="">Select Batch</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>{b.batchName}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Section</label>
            <select value={sectionId} onChange={(e) => setSectionId(e.target.value)} className={inputCls}>
              <option value="">Select Section</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>Section {s.sectionName}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Current Semester</label>
            <select value={currentSemesterId} onChange={(e) => setCurrentSemesterId(e.target.value)} className={inputCls}>
              <option value="">Select Semester</option>
              {semesters.map((sem) => (
                <option key={sem.id} value={sem.id}>{sem.semesterName}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Enrollment Status</label>
            <select value={enrollmentStatus} onChange={(e) => setEnrollmentStatus(e.target.value as any)} className={inputCls}>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="GRADUATED">GRADUATED</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
          </div>

          <div>
            <label className={labelCls}>Branch</label>
            <input type="text" value={branch} onChange={(e) => setBranch(e.target.value)} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Current Academic Year (1-10)</label>
            <input type="number" min={1} max={10} value={year} onChange={(e) => setYear(e.target.value)} className={inputCls} />
          </div>
        </div>
      </div>

      {/* Previous Academic Percentages */}
      <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Previous Academic Information
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>SSC / 10th Percentage (0-100)</label>
            <input type="number" step="0.01" min={0} max={100} value={sscPercentage} onChange={(e) => setSscPercentage(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Inter / 12th / Diploma % (0-100)</label>
            <input type="number" step="0.01" min={0} max={100} value={interPercentage} onChange={(e) => setInterPercentage(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Previous Qualification % (0-100)</label>
            <input type="number" step="0.01" min={0} max={100} value={previousPercentage} onChange={(e) => setPreviousPercentage(e.target.value)} className={inputCls} />
          </div>
        </div>
      </div>

      {/* Reason for Audit Log */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
        <label className={labelCls}>Reason for Modification (Audit Log)</label>
        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Optional note explaining why these official details were updated"
          className={inputCls}
        />
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSaving}>
          <X className="w-4 h-4 mr-1.5" /> Cancel
        </Button>
        <Button type="submit" variant="primary" isLoading={isSaving}>
          <Save className="w-4 h-4 mr-1.5" /> Save Changes
        </Button>
      </div>
    </form>
  );
};
