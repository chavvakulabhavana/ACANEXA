import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, ChevronRight, Filter, Users, ArrowUpDown } from 'lucide-react';
import { studentsService } from '../../services/students.service';
import type { StudentListItem } from '../../services/students.service';
import { academicService } from '../../services/academic.service';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Table } from '../../components/ui/Table';
import type { Column } from '../../components/ui/Table';
import { Badge } from '../../components/ui/Badge';
import { StudentProfileView } from '../../components/shared/StudentProfileView';

export const StudentSearch: React.FC = () => {
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [programId, setProgramId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const [status, setStatus] = useState('');
  const [sortBy, setSortBy] = useState<'hallTicketNumber' | 'name' | 'batch' | 'status' | 'createdAt'>('hallTicketNumber');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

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

  const { data: statusCounts } = useQuery({
    queryKey: ['studentStatusCounts'],
    queryFn: () => studentsService.getStatusCounts(),
  });

  const {
    data: directoryResponse,
    isLoading: isDirectoryLoading,
    isError: isDirectoryError,
  } = useQuery({
    queryKey: [
      'studentsDirectory',
      activeSearch,
      departmentId,
      programId,
      batchId,
      sectionId,
      semesterId,
      status,
      sortBy,
      sortOrder,
      page,
    ],
    queryFn: () =>
      studentsService.getStudents({
        search: activeSearch,
        departmentId: departmentId ? Number(departmentId) : undefined,
        programId: programId ? Number(programId) : undefined,
        batchId: batchId ? Number(batchId) : undefined,
        sectionId: sectionId ? Number(sectionId) : undefined,
        semesterId: semesterId ? Number(semesterId) : undefined,
        status: status || undefined,
        sortBy,
        sortOrder,
        page,
        limit: 15,
      }),
  });

  const {
    data: studentProfile,
    isLoading: isProfileLoading,
    isError: isProfileError,
  } = useQuery({
    queryKey: ['studentDetailProfile', selectedStudentId],
    queryFn: () => (selectedStudentId ? studentsService.getStudentById(selectedStudentId) : null),
    enabled: Boolean(selectedStudentId),
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setActiveSearch(searchInput.trim());
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setActiveSearch('');
    setDepartmentId('');
    setProgramId('');
    setBatchId('');
    setSectionId('');
    setSemesterId('');
    setStatus('');
    setSortBy('hallTicketNumber');
    setSortOrder('asc');
    setPage(1);
  };

  const hasFilters = Boolean(
    activeSearch || departmentId || programId || batchId || sectionId || semesterId || status
  );

  const studentColumns: Column<StudentListItem>[] = [
    {
      header: 'Hall Ticket',
      accessor: (row) => (
        <span className="font-mono font-bold text-primary-600 dark:text-primary-400">
          {row.hallTicketNumber}
        </span>
      ),
    },
    {
      header: 'Student Name',
      accessor: (row) => (
        <span className="font-semibold text-slate-900 dark:text-slate-100">{row.name}</span>
      ),
    },
    {
      header: 'Department',
      accessor: (row) => row.departmentCode || row.departmentName || '—',
    },
    {
      header: 'Program',
      accessor: (row) => row.programCode || row.programName || '—',
    },
    {
      header: 'Batch',
      accessor: (row) => row.batchName || '—',
    },
    {
      header: 'Section',
      accessor: (row) => (row.sectionName ? `Sec ${row.sectionName}` : '—'),
    },
    {
      header: 'Status',
      accessor: (row) => {
        const s = row.enrollmentStatus || 'ACTIVE';
        const variant = s === 'ACTIVE' ? 'success' : s === 'GRADUATED' ? 'info' : s === 'SUSPENDED' ? 'danger' : 'warning';
        return <Badge variant={variant}>{s}</Badge>;
      },
    },
    {
      header: 'Action',
      accessor: (row) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => setSelectedStudentId(row.hallTicketNumber || row.id)}
          className="text-xs py-1 px-2.5"
        >
          View Profile <ChevronRight className="w-3.5 h-3.5 ml-1" />
        </Button>
      ),
    },
  ];

  const studentsList = directoryResponse?.students || [];
  const pagination = directoryResponse?.pagination || { page: 1, limit: 15, total: 0, totalPages: 0 };

  if (selectedStudentId) {
    if (isProfileLoading) {
      return (
        <div className="space-y-4">
          <div className="h-36 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
          <div className="h-12 rounded-xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
          <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
        </div>
      );
    }

    if (isProfileError || !studentProfile) {
      return (
        <div className="p-10 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
            Unable to load profile for &ldquo;{selectedStudentId}&rdquo;.
          </p>
          <Button variant="outline" size="sm" onClick={() => setSelectedStudentId(null)}>
            Back to Student Directory
          </Button>
        </div>
      );
    }

    return (
      <StudentProfileView
        student={studentProfile}
        onBack={() => setSelectedStudentId(null)}
        backLabel="Back to Student Directory"
      />
    );
  }

  return (
    <div className="space-y-6 text-left">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            Student Directory &amp; Search
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live PostgreSQL directory with academic filtering, sorting, and complete student profiles.
          </p>
        </div>
        {statusCounts && (
          <div className="flex items-center gap-3">
            <div className="px-3.5 py-1.5 bg-primary-50 dark:bg-primary-950/40 border border-primary-200 dark:border-primary-800/40 rounded-xl text-xs font-semibold text-primary-700 dark:text-primary-300">
              Total Students: <span className="font-bold tabular-nums">{statusCounts.students}</span>
            </div>
            <div className="px-3.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              Enrollments: <span className="font-bold tabular-nums">{statusCounts.enrollments}</span>
            </div>
          </div>
        )}
      </div>

      {/* Filters Card */}
      <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 uppercase tracking-wider">
            <Filter className="w-3.5 h-3.5" /> Search &amp; Filter Students
          </span>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <ArrowUpDown className="w-3.5 h-3.5" />
              <select
                value={`${sortBy}:${sortOrder}`}
                onChange={(e) => {
                  const [sb, so] = e.target.value.split(':');
                  setSortBy(sb as typeof sortBy);
                  setSortOrder(so as 'asc' | 'desc');
                  setPage(1);
                }}
                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
              >
                <option value="hallTicketNumber:asc">Hall Ticket (A→Z)</option>
                <option value="hallTicketNumber:desc">Hall Ticket (Z→A)</option>
                <option value="name:asc">Name (A→Z)</option>
                <option value="name:desc">Name (Z→A)</option>
                <option value="batch:desc">Newest Batch</option>
                <option value="status:asc">Status</option>
              </select>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-xs text-rose-500 hover:text-rose-600 font-semibold underline"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex gap-3">
          <div className="relative flex-grow">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by Hall Ticket, Name, Email, or Phone..."
              className="w-full pl-10 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-primary-500 text-slate-900 dark:text-slate-100"
            />
          </div>
          <Button type="submit" variant="primary" size="sm" className="px-5">
            Search
          </Button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-1">
          <div>
            <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase block mb-1">Department</label>
            <Select
              options={[
                { label: 'All Departments', value: '' },
                ...departments.map((d) => ({
                  label: `${d.departmentCode} - ${d.departmentName}`,
                  value: d.id,
                })),
              ]}
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setProgramId('');
                setBatchId('');
                setSectionId('');
                setPage(1);
              }}
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase block mb-1">Program</label>
            <Select
              options={[
                { label: 'All Programs', value: '' },
                ...programs.map((p) => ({
                  label: `${p.programCode} - ${p.programName}`,
                  value: p.id,
                })),
              ]}
              value={programId}
              onChange={(e) => {
                setProgramId(e.target.value);
                setBatchId('');
                setSectionId('');
                setPage(1);
              }}
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase block mb-1">Batch</label>
            <Select
              options={[
                { label: 'All Batches', value: '' },
                ...batches.map((b) => ({ label: b.batchName, value: b.id })),
              ]}
              value={batchId}
              onChange={(e) => {
                setBatchId(e.target.value);
                setSectionId('');
                setPage(1);
              }}
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase block mb-1">Section</label>
            <Select
              options={[
                { label: 'All Sections', value: '' },
                ...sections.map((s) => ({ label: `Section ${s.sectionName}`, value: s.id })),
              ]}
              value={sectionId}
              onChange={(e) => {
                setSectionId(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase block mb-1">Semester</label>
            <Select
              options={[
                { label: 'All Semesters', value: '' },
                ...semesters.map((sem) => ({ label: sem.semesterName, value: sem.id })),
              ]}
              value={semesterId}
              onChange={(e) => {
                setSemesterId(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase block mb-1">Status</label>
            <Select
              options={[
                { label: 'All Statuses', value: '' },
                { label: 'Active', value: 'ACTIVE' },
                { label: 'Inactive', value: 'INACTIVE' },
                { label: 'Graduated', value: 'GRADUATED' },
                { label: 'Suspended', value: 'SUSPENDED' },
              ]}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Enrolled Students Roster ({pagination.total})
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Page {pagination.page} of {pagination.totalPages || 1}
          </span>
        </div>

        {isDirectoryLoading ? (
          <div className="space-y-2.5 py-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-11 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : isDirectoryError ? (
          <div className="py-12 text-center text-xs text-rose-500">
            Unable to connect to the student database. Please verify your backend connection.
          </div>
        ) : studentsList.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
            <Users className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="font-semibold text-slate-700 dark:text-slate-200">No matching students found</p>
            <p className="max-w-sm mx-auto">
              Adjust your search/filters or import students via the Universal Excel Import center.
            </p>
          </div>
        ) : (
          <>
            <Table
              columns={studentColumns}
              data={studentsList}
              isLoading={false}
              emptyMessage="No students found."
            />

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="text-xs"
                >
                  Previous
                </Button>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold tabular-nums">
                  Showing {(pagination.page - 1) * pagination.limit + 1} to{' '}
                  {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} students
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="text-xs"
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
