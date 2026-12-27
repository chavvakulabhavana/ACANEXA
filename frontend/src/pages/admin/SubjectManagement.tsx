import React, { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Edit2, Trash2, Search } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "../../api/admin.api";
import type { Subject } from "../../types";
import { Table } from "../../components/ui/Table";
import type { Column } from "../../components/ui/Table";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";

const subjectSchema = z.object({
  subjectCode: z.string().trim().min(1, "Subject Code is required"),
  subjectName: z.string().trim().min(1, "Subject Name is required"),
  credits: z.coerce.number().min(0, "Credits must be 0 or greater"),
  semester: z.string().trim().min(1, "Semester is required"),
  academicYear: z.string().trim().optional().default(""),
  department: z.string().trim().optional().default("CSE"),
});

type SubjectFormValues = z.infer<typeof subjectSchema>;

const DEFAULT_SEMESTERS = ["1-1", "1-2", "2-1", "2-2", "3-1", "3-2", "4-1", "4-2"];

export const SubjectManagement: React.FC = () => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [semesterFilter, setSemesterFilter] = useState<string>("");
  const [yearFilter, setYearFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<string>("subjectCode");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  // Load distinct semesters & academic years from PostgreSQL
  const { data: filtersResponse } = useQuery({
    queryKey: ["subjectFilterOptions"],
    queryFn: () => adminApi.getSubjectFilters(),
  });

  // Fetch subjects list from PostgreSQL
  const { data: response, isLoading } = useQuery({
    queryKey: [
      "subjectsList",
      semesterFilter,
      yearFilter,
      searchQuery.trim(),
      sortBy,
      sortDir,
    ],
    queryFn: () => {
      const params: Record<string, string> = {};
      if (semesterFilter) params.semester = semesterFilter;
      if (yearFilter) params.academicYear = yearFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (sortBy) params.sortBy = sortBy;
      params.sortDir = sortDir;
      return adminApi.getSubjects(params);
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SubjectFormValues>({
    resolver: zodResolver(subjectSchema) as any,
  });

  const invalidateSubjects = () => {
    queryClient.invalidateQueries({ queryKey: ["subjectsList"] });
    queryClient.invalidateQueries({ queryKey: ["subjectFilterOptions"] });
  };

  // Mutators
  const createMutation = useMutation({
    mutationFn: (data: SubjectFormValues) => adminApi.createSubject(data),
    onSuccess: () => {
      invalidateSubjects();
      toast.success("Subject created successfully");
      setModalOpen(false);
      reset();
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to create subject");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<SubjectFormValues> }) =>
      adminApi.updateSubject(id, data),
    onSuccess: () => {
      invalidateSubjects();
      toast.success("Subject updated successfully");
      setModalOpen(false);
      reset();
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to update subject");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteSubject(id),
    onSuccess: () => {
      invalidateSubjects();
      toast.success("Subject deleted successfully");
      setDeleteConfirmId(null);
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to delete subject");
      setDeleteConfirmId(null);
    },
  });

  const semesterValues = useMemo(() => {
    const serverSems = filtersResponse?.data?.semesters || [];
    const merged = new Set([...DEFAULT_SEMESTERS, ...serverSems]);
    return Array.from(merged).sort((a, b) => a.localeCompare(b));
  }, [filtersResponse]);

  const academicYearValues = useMemo(() => {
    const serverYears = filtersResponse?.data?.academicYears || [];
    return Array.from(new Set(serverYears)).sort((a, b) => b.localeCompare(a));
  }, [filtersResponse]);

  const handleAdd = () => {
    setEditingSubject(null);
    reset({
      subjectCode: "",
      subjectName: "",
      credits: 4,
      semester: semesterFilter || "1-1",
      academicYear: yearFilter || academicYearValues[0] || "",
      department: "CSE",
    });
    setModalOpen(true);
  };

  const handleEdit = (subject: Subject) => {
    setEditingSubject(subject);
    reset({
      subjectCode: subject.subjectCode || "",
      subjectName: subject.subjectName || "",
      credits: subject.credits ?? 0,
      semester: subject.semester || "",
      academicYear: subject.academicYear || "",
      department: subject.department || "CSE",
    });
    setModalOpen(true);
  };

  const onSubmit = (values: SubjectFormValues) => {
    if (editingSubject) {
      updateMutation.mutate({ id: editingSubject.id, data: values });
    } else {
      createMutation.mutate(values);
    }
  };

  const subjects: Subject[] = response?.data || [];

  const columns: Column<Subject>[] = [
    {
      header: "Subject Code",
      accessor: (row) => (
        <span className="font-mono font-semibold text-primary-600 dark:text-primary-400">
          {row.subjectCode || "—"}
        </span>
      ),
      sortable: true,
      sortKey: "subjectCode",
    },
    {
      header: "Name",
      accessor: (row) => (
        <span className="font-medium text-slate-900 dark:text-slate-100">
          {row.subjectName || "—"}
        </span>
      ),
      sortable: true,
      sortKey: "subjectName",
    },
    {
      header: "Credits",
      accessor: (row) => (
        <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-200">
          {row.credits ?? "—"}
        </span>
      ),
      sortable: true,
      sortKey: "credits",
    },
    {
      header: "Semester",
      accessor: (row) =>
        row.semester ? (
          <Badge variant="info">{row.semester}</Badge>
        ) : (
          <span className="text-xs italic text-slate-400 dark:text-slate-500">
            Not Set
          </span>
        ),
      sortable: true,
      sortKey: "semester",
    },
    {
      header: "Academic Year",
      accessor: (row) =>
        row.academicYear ? (
          <span className="tabular-nums text-slate-700 dark:text-slate-300">
            {row.academicYear}
          </span>
        ) : (
          <span className="text-xs italic text-slate-400 dark:text-slate-500">
            Not Set
          </span>
        ),
      sortable: true,
      sortKey: "academicYear",
    },
    {
      header: "Actions",
      accessor: (row) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleEdit(row)}
            id={`edit-subject-btn-${row.id}`}
            title={`Edit ${row.subjectCode}`}
          >
            <Edit2 className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => setDeleteConfirmId(row.id)}
            id={`delete-subject-btn-${row.id}`}
            title={`Delete ${row.subjectCode}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  const semesterFilterOptions = [
    { label: "All Semesters", value: "" },
    ...semesterValues.map((s) => ({ label: s, value: s })),
  ];

  const yearFilterOptions = [
    { label: "All Academic Years", value: "" },
    ...academicYearValues.map((y) => ({ label: y, value: y })),
  ];

  const semesterFormOptions = semesterValues.map((s) => ({
    label: s,
    value: s,
  }));

  const yearFormOptions = [
    { label: "Select Academic Year", value: "" },
    ...academicYearValues.map((y) => ({ label: y, value: y })),
  ];

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Subject Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            View, search, filter, and update institutional course subjects from PostgreSQL.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="neutral">{subjects.length} Subject(s)</Badge>
          <Button
            variant="primary"
            size="md"
            onClick={handleAdd}
            id="add-subject-trigger-btn"
          >
            <Plus className="w-4 h-4 mr-2" /> Add Subject
          </Button>
        </div>
      </div>

      {/* Filter controls */}
      <div className="flex flex-col sm:flex-row sm:items-end gap-4 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
        <div className="w-full sm:w-64">
          <Input
            label="Search Subject"
            placeholder="Code or name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            icon={<Search className="w-4 h-4" />}
            id="subject-search-input"
          />
        </div>
        <div className="w-full sm:w-48">
          <Select
            options={semesterFilterOptions}
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            label="Filter by Semester"
            id="subject-sem-filter"
          />
        </div>
        <div className="w-full sm:w-52">
          <Select
            options={yearFilterOptions}
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            label="Filter by Academic Year"
            id="subject-year-filter"
          />
        </div>
        {(semesterFilter || yearFilter || searchQuery) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSemesterFilter("");
              setYearFilter("");
              setSearchQuery("");
            }}
            id="subject-clear-filters-btn"
          >
            Clear Filters
          </Button>
        )}
      </div>

      <Table
        columns={columns}
        data={subjects}
        isLoading={isLoading}
        onSort={(key, dir) => {
          setSortBy(key);
          setSortDir(dir);
        }}
        emptyMessage="No subjects found matching the selected filters."
        id="subjects-table"
      />

      {/* Add / Edit Subject Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSubject ? `Edit Subject — ${editingSubject.subjectCode}` : "Add New Subject"}
        size="md"
        id="subject-form-modal"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              {...register("subjectCode")}
              label="Subject Code *"
              placeholder="e.g. 23CS401PC"
              error={errors.subjectCode?.message}
              id="subject-code-field"
            />
            <Input
              {...register("subjectName")}
              label="Subject Name *"
              placeholder="e.g. Discrete Mathematics"
              error={errors.subjectName?.message}
              id="subject-name-field"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              {...register("credits")}
              label="Credits *"
              type="number"
              min="0"
              step="1"
              placeholder="4"
              error={errors.credits?.message}
              id="subject-credits-field"
            />
            <Select
              {...register("semester")}
              options={semesterFormOptions}
              label="Semester *"
              error={errors.semester?.message}
              id="subject-semester-field"
            />
            <Select
              {...register("academicYear")}
              options={yearFormOptions}
              label="Academic Year"
              error={errors.academicYear?.message}
              id="subject-year-field"
            />
          </div>

          <Input
            {...register("department")}
            label="Department"
            placeholder="e.g. CSE"
            error={errors.department?.message}
            id="subject-department-field"
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setModalOpen(false)}
              id="subject-form-cancel"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createMutation.isPending || updateMutation.isPending}
              id="subject-form-submit"
            >
              {editingSubject ? "Save Changes" : "Create Subject"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
        onConfirm={() =>
          deleteConfirmId && deleteMutation.mutate(deleteConfirmId)
        }
        title="Delete Subject"
        message="Are you sure you want to delete this subject? Existing examination records remain preserved, and the subject can be restored by re-importing or re-adding its code."
        id="delete-subject-confirm"
      />
    </div>
  );
};
