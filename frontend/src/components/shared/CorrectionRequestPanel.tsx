import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FileEdit, Send, History } from 'lucide-react';
import toast from 'react-hot-toast';
import { studentSelfService } from '../../services/studentSelfService.service';
import type { CorrectionFieldOption } from '../../services/studentSelfService.service';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { formatDateTime } from '../../utils/formatters';

interface CorrectionRequestPanelProps {
  fieldOptions: CorrectionFieldOption[];
}

export const CorrectionRequestPanel: React.FC<CorrectionRequestPanelProps> = ({
  fieldOptions,
}) => {
  const qc = useQueryClient();
  const [fieldName, setFieldName] = useState(fieldOptions[0]?.value || 'date_of_birth');
  const [requestedValue, setRequestedValue] = useState('');
  const [reason, setReason] = useState('');

  const { data: requests = [], isLoading: isReqLoading } = useQuery({
    queryKey: ['myCorrectionRequests'],
    queryFn: () => studentSelfService.getCorrectionRequests(),
  });

  const { data: auditLogs = [], isLoading: isAuditLoading } = useQuery({
    queryKey: ['myProfileAuditLogs'],
    queryFn: () => studentSelfService.getAuditLogs(),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      studentSelfService.submitCorrectionRequest({
        fieldName,
        requestedValue: requestedValue.trim(),
        reason: reason.trim(),
      }),
    onSuccess: () => {
      toast.success('Correction request submitted for Admin review.');
      setRequestedValue('');
      setReason('');
      qc.invalidateQueries({ queryKey: ['myCorrectionRequests'] });
      qc.invalidateQueries({ queryKey: ['studentSelfDashboard'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Could not submit correction request.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestedValue.trim() || !reason.trim()) {
      toast.error('Please enter both the requested value and reason.');
      return;
    }
    submitMutation.mutate();
  };

  return (
    <div className="space-y-6 text-left">
      {/* Submit Form */}
      <form
        onSubmit={handleSubmit}
        className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4"
      >
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileEdit className="w-4 h-4 text-primary-500" /> Request Official Information Correction
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Official fields (name, DOB, gender, hall ticket, percentages, section) require Admin approval before updating.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Official Field
            </label>
            <select
              value={fieldName}
              onChange={(e) => setFieldName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              {fieldOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Requested New Value
            </label>
            <input
              type="text"
              value={requestedValue}
              onChange={(e) => setRequestedValue(e.target.value)}
              placeholder={fieldName === 'date_of_birth' ? 'YYYY-MM-DD (e.g., 2004-08-15)' : 'Enter corrected value'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Reason / Supporting Detail
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this official record needs correction (e.g., matches SSC certificate)."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" isLoading={submitMutation.isPending}>
            <Send className="w-4 h-4 mr-1.5" /> Submit Request
          </Button>
        </div>
      </form>

      {/* Request History */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">My Correction Requests</h3>
        {isReqLoading ? (
          <div className="h-20 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ) : requests.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
            No correction requests submitted yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-2.5">Field</th>
                  <th className="px-4 py-2.5">Current → Requested</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Reviewer Note</th>
                  <th className="px-4 py-2.5">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-slate-100">{r.fieldLabel}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                      <span className="line-through text-slate-400">{r.currentValue || 'Not Set'}</span> →{' '}
                      <span className="font-semibold text-primary-600 dark:text-primary-400">{r.requestedValue}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant={r.status === 'APPROVED' ? 'success' : r.status === 'REJECTED' ? 'danger' : 'warning'}>
                        {r.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">{r.reviewerNotes || '—'}</td>
                    <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">{formatDateTime(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audit History */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <History className="w-4 h-4 text-primary-500" /> Profile Change Audit History
        </h3>
        {isAuditLoading ? (
          <div className="h-20 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ) : auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
            No profile modifications logged yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-2.5">Field</th>
                  <th className="px-4 py-2.5">Previous</th>
                  <th className="px-4 py-2.5">New Value</th>
                  <th className="px-4 py-2.5">Source / By</th>
                  <th className="px-4 py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-800 dark:text-slate-200">{log.fieldName}</td>
                    <td className="px-4 py-2.5 text-slate-400">{log.oldValue || '—'}</td>
                    <td className="px-4 py-2.5 text-emerald-600 dark:text-emerald-400 font-semibold">{log.newValue || '—'}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={log.changeSource === 'CORRECTION_APPROVED' ? 'info' : 'neutral'}>
                        {log.changeSource}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
