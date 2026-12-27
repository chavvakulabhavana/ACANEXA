import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Bell,
  Download,
  Edit2,
  ExternalLink,
  Eye,
  Plus,
  Search,
  Trash2,
  Trophy,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  FACULTY_ACHIEVEMENT_CATEGORIES,
  facultyPortfolioService,
  type FacultyAchievementItem,
} from '../../services/facultyPortfolio.service';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { FileUpload } from '../../components/ui/FileUpload';
import { DocumentPreviewModal } from '../../components/shared/DocumentPreviewModal';
import { formatDisplayDate } from '../../utils/formatters';

const achSchema = z.object({
  title: z.string().trim().min(2, 'Achievement title is required.'),
  category: z.string().min(1, 'Category is required.'),
  description: z.string().max(3000).optional().default(''),
  achievementDate: z.string().min(1, 'Achievement date is required.'),
  issuingOrganization: z.string().trim().max(255).optional().default(''),
  externalUrl: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((v) => {
      if (!v) return true;
      try {
        const u = new URL(v);
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    }, 'Must be a valid http:// or https:// URL.'),
});

type AchFormValues = z.infer<typeof achSchema>;

const ALLOWED_EXTS = ['.pdf', '.jpg', '.jpeg', '.png'];

const validateClientFile = (file: File | null): string | null => {
  if (!file) return null;
  const lower = file.name.toLowerCase();
  if (!ALLOWED_EXTS.some((ext) => lower.endsWith(ext))) {
    return 'Only PDF, JPG, JPEG, and PNG files are allowed.';
  }
  if (file.size > 5 * 1024 * 1024) {
    return 'File size must be 5 MB or smaller.';
  }
  return null;
};

export const MyAchievementsPage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FacultyAchievementItem | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [previewState, setPreviewState] = useState<{
    isOpen: boolean;
    title: string;
    fileName: string;
    url: string | null;
    isObjectUrl: boolean;
    mimeType: string;
    isLoading: boolean;
    error: string | null;
  }>({
    isOpen: false,
    title: '',
    fileName: '',
    url: null,
    isObjectUrl: false,
    mimeType: '',
    isLoading: false,
    error: null,
  });

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['facultyMyAchievements', search.trim(), categoryFilter, statusFilter],
    queryFn: () =>
      facultyPortfolioService.listMyAchievements({
        search: search.trim() || undefined,
        category: categoryFilter || undefined,
        status: statusFilter || undefined,
      }),
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ['facultySelfNotifications'],
    queryFn: () => facultyPortfolioService.listSelfNotifications(),
  });

  const achNotifs = notifications
    .filter((n) => n.category === 'FACULTY_ACHIEVEMENT' && !n.isRead)
    .slice(0, 3);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AchFormValues>({
    resolver: zodResolver(achSchema) as any,
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['facultyMyAchievements'] });
    qc.invalidateQueries({ queryKey: ['facultySelfSummary'] });
    qc.invalidateQueries({ queryKey: ['facultySelfNotifications'] });
  };

  const createMutation = useMutation({
    mutationFn: (fd: FormData) => facultyPortfolioService.createAchievement(fd),
    onSuccess: () => {
      invalidateAll();
      toast.success('Achievement submitted for Admin/HOD verification.');
      setModalOpen(false);
      setSelectedFile(null);
      reset();
    },
    onError: (err: any) => toast.error(err.message || 'Failed to submit achievement.'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, fd }: { id: string; fd: FormData }) =>
      facultyPortfolioService.updateMyAchievement(id, fd),
    onSuccess: () => {
      invalidateAll();
      toast.success('Achievement updated successfully.');
      setModalOpen(false);
      setEditing(null);
      setSelectedFile(null);
      reset();
    },
    onError: (err: any) => toast.error(err.message || 'Failed to update achievement.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => facultyPortfolioService.deleteMyAchievement(id),
    onSuccess: () => {
      invalidateAll();
      toast.success('Achievement deleted.');
      setDeleteId(null);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete achievement.');
      setDeleteId(null);
    },
  });

  const openAdd = () => {
    setEditing(null);
    setSelectedFile(null);
    setFileError(null);
    reset({
      title: '',
      category: FACULTY_ACHIEVEMENT_CATEGORIES[0],
      description: '',
      achievementDate: '',
      issuingOrganization: '',
      externalUrl: '',
    });
    setModalOpen(true);
  };

  const openEdit = (item: FacultyAchievementItem) => {
    setEditing(item);
    setSelectedFile(null);
    setFileError(null);
    reset({
      title: item.title,
      category: item.category,
      description: item.description || '',
      achievementDate: item.achievementDate,
      issuingOrganization: item.issuingOrganization || '',
      externalUrl: item.externalUrl || '',
    });
    setModalOpen(true);
  };

  const onSubmit = (values: AchFormValues) => {
    const err = validateClientFile(selectedFile);
    if (err) {
      setFileError(err);
      return;
    }
    setFileError(null);
    const fd = new FormData();
    fd.append('title', values.title);
    fd.append('category', values.category);
    fd.append('description', values.description || '');
    fd.append('achievementDate', values.achievementDate);
    fd.append('issuingOrganization', values.issuingOrganization || '');
    fd.append('externalUrl', values.externalUrl || '');
    if (selectedFile) fd.append('file', selectedFile);

    if (editing) {
      updateMutation.mutate({ id: editing.id, fd });
    } else {
      createMutation.mutate(fd);
    }
  };

  const handlePreview = async (item: FacultyAchievementItem) => {
    setPreviewState({
      isOpen: true,
      title: item.title,
      fileName: item.fileName,
      url: null,
      isObjectUrl: false,
      mimeType: item.fileMimeType,
      isLoading: true,
      error: null,
    });
    try {
      const res = await facultyPortfolioService.fetchFileBlobUrl(item);
      setPreviewState((prev) => ({
        ...prev,
        url: res.url,
        isObjectUrl: res.isObjectUrl,
        mimeType: res.mimeType,
        isLoading: false,
      }));
    } catch (err: any) {
      setPreviewState((prev) => ({
        ...prev,
        isLoading: false,
        error: err.message || 'Unable to load preview.',
      }));
    }
  };

  const handleDownload = async (item: FacultyAchievementItem) => {
    try {
      await facultyPortfolioService.downloadFile(item);
    } catch (err: any) {
      toast.error(err.message || 'Failed to download supporting document.');
    }
  };

  const statusBadge = (status: FacultyAchievementItem['status']) => {
    const variant =
      status === 'approved' ? 'success' : status === 'rejected' ? 'danger' : 'warning';
    return <Badge variant={variant}>{status.toUpperCase()}</Badge>;
  };

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-primary-500" /> My Achievements
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Submit research publications, patents, presentations, awards, and professional milestones.
          </p>
        </div>
        <Button variant="primary" onClick={openAdd} id="faculty-add-ach-btn">
          <Plus className="w-4 h-4 mr-1.5" /> Add Achievement
        </Button>
      </div>

      {/* Unread verification alerts */}
      {achNotifs.length > 0 && (
        <div className="space-y-2">
          {achNotifs.map((n) => (
            <div
              key={n.id}
              className="p-3.5 rounded-2xl border border-primary-200 dark:border-primary-800/60 bg-primary-50/70 dark:bg-primary-950/30 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 text-xs">
                <Bell className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900 dark:text-slate-100">{n.title}</p>
                  <p className="text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await facultyPortfolioService.markNotificationRead(n.id);
                  qc.invalidateQueries({ queryKey: ['facultySelfNotifications'] });
                }}
                className="text-[11px] font-semibold text-primary-600 dark:text-primary-400 hover:underline shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <Input
          label="Search Achievements"
          placeholder="Title, institution, or details..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          icon={<Search className="w-4 h-4" />}
        />
        <Select
          label="Category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          options={[
            { label: 'All Categories', value: '' },
            ...FACULTY_ACHIEVEMENT_CATEGORIES.map((c) => ({ label: c, value: c })),
          ]}
        />
        <Select
          label="Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[
            { label: 'All Statuses', value: '' },
            { label: 'Pending', value: 'pending' },
            { label: 'Approved', value: 'approved' },
            { label: 'Rejected', value: 'rejected' },
          ]}
        />
      </div>

      {/* List */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Trophy className="w-10 h-10" />}
          title="No achievements found"
          description={
            search || categoryFilter || statusFilter
              ? 'Try clearing your search or filters.'
              : 'Add your first research publication, patent, award, or professional achievement.'
          }
          actionText="Add Achievement"
          onAction={openAdd}
          id="faculty-achs-empty"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </h3>
                    <p className="text-xs text-primary-600 dark:text-primary-400 font-medium mt-0.5">
                      {item.category}
                    </p>
                  </div>
                  {statusBadge(item.status)}
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  {item.issuingOrganization && (
                    <p>
                      <span className="text-slate-400">Organization / Institution:</span>{' '}
                      {item.issuingOrganization}
                    </p>
                  )}
                  <p>
                    <span className="text-slate-400">Date:</span>{' '}
                    {formatDisplayDate(item.achievementDate) || item.achievementDate}
                  </p>
                </div>

                {item.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {item.description}
                  </p>
                )}

                {item.externalUrl && (
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> View Publication / Link
                  </a>
                )}

                {item.remarks && (
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
                    <strong className="text-slate-800 dark:text-slate-100">Admin/HOD Remarks:</strong>{' '}
                    {item.remarks}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  {item.hasFile && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => handlePreview(item)}>
                        <Eye className="w-3.5 h-3.5 mr-1" /> Preview
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => handleDownload(item)}>
                        <Download className="w-3.5 h-3.5 mr-1" /> Download
                      </Button>
                    </>
                  )}
                </div>
                {item.status !== 'approved' ? (
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => setDeleteId(item.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ) : (
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Verified Record
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Achievement' : 'Submit New Achievement'}
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          <Input
            {...register('title')}
            label="Achievement Title *"
            placeholder="e.g. Best Paper Award at IEEE ICRA"
            error={errors.title?.message}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              {...register('category')}
              label="Category *"
              options={FACULTY_ACHIEVEMENT_CATEGORIES.map((c) => ({ label: c, value: c }))}
              error={errors.category?.message}
            />
            <Input
              {...register('achievementDate')}
              type="date"
              label="Achievement Date *"
              error={errors.achievementDate?.message}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              {...register('issuingOrganization')}
              label="Issuing Organization / Institution"
              placeholder="e.g. IEEE / Springer / University"
              error={errors.issuingOrganization?.message}
            />
            <Input
              {...register('externalUrl')}
              label="External URL (Optional)"
              placeholder="https://doi.org/..."
              error={errors.externalUrl?.message}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Description
            </label>
            <textarea
              {...register('description')}
              rows={3}
              placeholder="Key details, authors, journal, patent number, or impact..."
              className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Supporting Document / Proof (Optional PDF, JPG, JPEG, PNG — max 5 MB)
            </label>
            <FileUpload
              onFileSelect={(f) => {
                setSelectedFile(f);
                setFileError(validateClientFile(f));
              }}
              accept=".pdf,.jpg,.jpeg,.png"
            />
            {fileError && <p className="text-xs text-rose-500 mt-1">{fileError}</p>}
          </div>
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createMutation.isPending || updateMutation.isPending}
            >
              {editing ? 'Save & Resubmit' : 'Submit Achievement'}
            </Button>
          </div>
        </form>
      </Modal>

      <DocumentPreviewModal
        {...previewState}
        onClose={() => setPreviewState((prev) => ({ ...prev, isOpen: false, url: null }))}
      />

      <ConfirmDialog
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
        title="Delete Achievement"
        message="Are you sure you want to permanently delete this achievement submission?"
      />
    </div>
  );
};
