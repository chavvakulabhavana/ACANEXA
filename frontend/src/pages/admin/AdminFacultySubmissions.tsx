import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileBadge2,
  Search,
  Trophy,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  facultyPortfolioService,
  type FacultyAchievementItem,
  type FacultyCertificateItem,
} from '../../services/facultyPortfolio.service';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { DocumentPreviewModal } from '../../components/shared/DocumentPreviewModal';
import { formatDisplayDate } from '../../utils/formatters';

export const AdminFacultySubmissions: React.FC = () => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'certificates' | 'achievements'>('certificates');
  const [statusFilter, setStatusFilter] = useState('pending');
  const [search, setSearch] = useState('');

  const [reviewModal, setReviewModal] = useState<{
    isOpen: boolean;
    kind: 'certificates' | 'achievements';
    id: string;
    title: string;
    facultyName: string;
    action: 'approved' | 'rejected';
  } | null>(null);
  const [remarks, setRemarks] = useState('');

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

  const { data: certs = [], isLoading: certsLoading } = useQuery({
    queryKey: ['adminFacultyCerts', statusFilter, search.trim()],
    queryFn: () =>
      facultyPortfolioService.adminListCertificates({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
      }),
  });

  const { data: achs = [], isLoading: achsLoading } = useQuery({
    queryKey: ['adminFacultyAchs', statusFilter, search.trim()],
    queryFn: () =>
      facultyPortfolioService.adminListAchievements({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
      }),
  });

  const reviewMutation = useMutation({
    mutationFn: async (payload: {
      kind: 'certificates' | 'achievements';
      id: string;
      status: 'approved' | 'rejected';
      remarks: string;
    }) => {
      if (payload.kind === 'certificates') {
        return facultyPortfolioService.adminReviewCertificate(payload.id, {
          status: payload.status,
          remarks: payload.remarks,
        });
      }
      return facultyPortfolioService.adminReviewAchievement(payload.id, {
        status: payload.status,
        remarks: payload.remarks,
      });
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['adminFacultyCerts'] });
      qc.invalidateQueries({ queryKey: ['adminFacultyAchs'] });
      toast.success(`Submission ${res.status} and faculty notified.`);
      setReviewModal(null);
      setRemarks('');
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to submit review.');
    },
  });

  const openPreview = async (item: FacultyCertificateItem | FacultyAchievementItem) => {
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

  const handleDownload = async (item: FacultyCertificateItem | FacultyAchievementItem) => {
    try {
      await facultyPortfolioService.downloadFile(item);
    } catch (err: any) {
      toast.error(err.message || 'Failed to download file.');
    }
  };

  const statusBadge = (status: string) => {
    const variant =
      status === 'approved' ? 'success' : status === 'rejected' ? 'danger' : 'warning';
    return <Badge variant={variant}>{status.toUpperCase()}</Badge>;
  };

  const activeItems = tab === 'certificates' ? certs : achs;
  const activeLoading = tab === 'certificates' ? certsLoading : achsLoading;

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Faculty Submissions Review
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Verify faculty certificates and achievements, preview supporting documents, and send approval remarks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('certificates')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              tab === 'certificates'
                ? 'bg-primary-600 text-white border-primary-600'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            }`}
          >
            <FileBadge2 className="w-4 h-4" /> Certificates ({certs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('achievements')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              tab === 'achievements'
                ? 'bg-primary-600 text-white border-primary-600'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            }`}
          >
            <Trophy className="w-4 h-4" /> Achievements ({achs.length})
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <Input
          label="Search Faculty or Submission"
          placeholder="Faculty name, ID, title, organization..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          icon={<Search className="w-4 h-4" />}
        />
        <Select
          label="Verification Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[
            { label: 'Pending Review', value: 'pending' },
            { label: 'Approved', value: 'approved' },
            { label: 'Rejected', value: 'rejected' },
            { label: 'All Statuses', value: '' },
          ]}
        />
      </div>

      {activeLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : activeItems.length === 0 ? (
        <EmptyState
          icon={tab === 'certificates' ? <FileBadge2 className="w-10 h-10" /> : <Trophy className="w-10 h-10" />}
          title={`No ${tab} found`}
          description="No faculty submissions match the selected status or search filter."
        />
      ) : (
        <div className="space-y-4">
          {activeItems.map((item: any) => (
            <div
              key={item.id}
              className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  {statusBadge(item.status)}
                  <Badge variant="info">{item.category}</Badge>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>{item.facultyName}</strong>{' '}
                  <span className="font-mono text-primary-600 dark:text-primary-400">
                    ({item.facultyCode})
                  </span>
                  {item.facultyDesignation ? ` • ${item.facultyDesignation}` : ''}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {item.issuingOrganization ? `${item.issuingOrganization} • ` : ''}
                  {formatDisplayDate(tab === 'certificates' ? item.issueDate : item.achievementDate)}
                  {tab === 'certificates' && item.expiryDate
                    ? ` (Expires: ${formatDisplayDate(item.expiryDate)})`
                    : ''}
                </p>
                {item.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{item.description}</p>
                )}
                {item.externalUrl && (
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> External Link
                  </a>
                )}
                {item.remarks && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 mt-1">
                    <strong>Remarks:</strong> {item.remarks}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {item.hasFile && (
                  <>
                    <Button variant="outline" size="sm" onClick={() => openPreview(item)}>
                      <Eye className="w-3.5 h-3.5 mr-1" /> Preview
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleDownload(item)}>
                      <Download className="w-3.5 h-3.5 mr-1" /> Download
                    </Button>
                  </>
                )}
                {item.status !== 'approved' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setRemarks('');
                      setReviewModal({
                        isOpen: true,
                        kind: tab,
                        id: item.id,
                        title: item.title,
                        facultyName: item.facultyName || '',
                        action: 'approved',
                      });
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Approve
                  </Button>
                )}
                {item.status !== 'rejected' && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      setRemarks('');
                      setReviewModal({
                        isOpen: true,
                        kind: tab,
                        id: item.id,
                        title: item.title,
                        facultyName: item.facultyName || '',
                        action: 'rejected',
                      });
                    }}
                  >
                    <XCircle className="w-3.5 h-3.5 mr-1" /> Reject
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Review Decision Modal */}
      <Modal
        isOpen={!!reviewModal?.isOpen}
        onClose={() => setReviewModal(null)}
        title={`${reviewModal?.action === 'approved' ? 'Approve' : 'Reject'} Submission`}
        size="md"
      >
        <div className="space-y-4 pt-2">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            You are about to{' '}
            <strong>{reviewModal?.action === 'approved' ? 'approve' : 'reject'}</strong>{' '}
            <strong>"{reviewModal?.title}"</strong> submitted by{' '}
            <strong>{reviewModal?.facultyName}</strong>.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Review Remarks {reviewModal?.action === 'rejected' ? '(Recommended)' : '(Optional)'}
            </label>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={3}
              placeholder="Enter verification feedback or remarks..."
              className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="ghost" onClick={() => setReviewModal(null)}>
              Cancel
            </Button>
            <Button
              variant={reviewModal?.action === 'approved' ? 'primary' : 'danger'}
              isLoading={reviewMutation.isPending}
              onClick={() =>
                reviewModal &&
                reviewMutation.mutate({
                  kind: reviewModal.kind,
                  id: reviewModal.id,
                  status: reviewModal.action,
                  remarks: remarks.trim(),
                })
              }
            >
              Confirm {reviewModal?.action === 'approved' ? 'Approval' : 'Rejection'}
            </Button>
          </div>
        </div>
      </Modal>

      <DocumentPreviewModal
        {...previewState}
        onClose={() => setPreviewState((prev) => ({ ...prev, isOpen: false, url: null }))}
      />
    </div>
  );
};
