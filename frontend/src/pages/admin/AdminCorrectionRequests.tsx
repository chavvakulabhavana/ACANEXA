import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, XCircle, ShieldCheck, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { studentSelfService } from '../../services/studentSelfService.service';
import type { CorrectionRequestItem } from '../../services/studentSelfService.service';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { formatDateTime } from '../../utils/formatters';

export const AdminCorrectionRequests: React.FC = () => {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  const { data: requests = [], isLoading, refetch } = useQuery({
    queryKey: ['adminCorrectionRequests', statusFilter],
    queryFn: () => studentSelfService.adminGetCorrectionRequests(statusFilter || undefined),
  });

  const reviewMutation = useMutation({
    mutationFn: (payload: { id: string; decision: 'APPROVED' | 'REJECTED'; notes?: string }) =>
      studentSelfService.adminReviewCorrectionRequest(payload.id, payload.decision, payload.notes),
    onSuccess: (_res, vars) => {
      toast.success(`Request ${vars.decision.toLowerCase()} successfully.`);
      qc.invalidateQueries({ queryKey: ['adminCorrectionRequests'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to review correction request.');
    },
  });

  const handleDecision = (item: CorrectionRequestItem, decision: 'APPROVED' | 'REJECTED') => {
    reviewMutation.mutate({
      id: item.id,
      decision,
      notes: notesById[item.id] || undefined,
    });
  };

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            Student Profile Correction Requests
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Review official field correction requests submitted by students. Approvals apply atomically with full audit logging.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh
        </Button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { label: 'All', value: '' },
          { label: 'Pending', value: 'PENDING' },
          { label: 'Approved', value: 'APPROVED' },
          { label: 'Rejected', value: 'REJECTED' },
        ].map((f) => (
          <button
            key={f.label}
            type="button"
            onClick={() => setStatusFilter(f.value)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              statusFilter === f.value
                ? 'bg-primary-600 text-white border-primary-600'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-500 dark:text-slate-400">
          No correction requests match the current filter.
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((item) => (
            <div
              key={item.id}
              className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">{item.studentName}</span>
                    <span className="font-mono text-xs text-primary-600 dark:text-primary-400">{item.hallTicketNumber}</span>
                    <Badge variant={item.status === 'APPROVED' ? 'success' : item.status === 'REJECTED' ? 'danger' : 'warning'}>
                      {item.status}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Submitted {formatDateTime(item.createdAt)}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {item.fieldLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
                  <p className="text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">Current Official Value</p>
                  <p className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">{item.currentValue || 'Not Set'}</p>
                </div>
                <div className="p-3 rounded-xl bg-primary-50/60 dark:bg-primary-950/25 border border-primary-200/70 dark:border-primary-800/50">
                  <p className="text-[10px] uppercase font-semibold text-primary-600 dark:text-primary-400">Requested Value</p>
                  <p className="font-bold text-primary-700 dark:text-primary-300 mt-0.5">{item.requestedValue}</p>
                </div>
              </div>

              {item.reason && (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">Reason:</span> {item.reason}
                </p>
              )}

              {item.status === 'PENDING' ? (
                <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="text"
                    placeholder="Optional reviewer note / reason..."
                    value={notesById[item.id] || ''}
                    onChange={(e) => setNotesById((p) => ({ ...p, [item.id]: e.target.value }))}
                    className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      isLoading={reviewMutation.isPending}
                      onClick={() => handleDecision(item, 'APPROVED')}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={reviewMutation.isPending}
                      onClick={() => handleDecision(item, 'REJECTED')}
                      className="text-rose-600 border-rose-300 hover:bg-rose-50 dark:text-rose-400 dark:border-rose-800"
                    >
                      <XCircle className="w-3.5 h-3.5 mr-1" /> Reject
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                  Reviewed by <span className="font-semibold">{item.reviewedByName || 'admin'}</span> on {formatDateTime(item.reviewedAt)}
                  {item.reviewerNotes ? ` — Note: "${item.reviewerNotes}"` : ''}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
