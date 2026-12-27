import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  UserCheck,
  UserPlus,
  UserX,
  AlertTriangle,
  Download,
  Search,
  RefreshCw,
  ShieldCheck,
  History,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../services/api';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { formatDateTime } from '../../utils/formatters';

interface ProvisionedCredential {
  studentId: string;
  hallTicketNumber: string;
  fullName: string;
  username: string;
  temporaryPassword: string;
}

const downloadCredentialsCsv = (creds: ProvisionedCredential[], label: string) => {
  const esc = (v: unknown) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ['Hall Ticket Number', 'Full Name', 'Username', 'Temporary Password'].join(',');
  const lines = creds.map((c) => [esc(c.hallTicketNumber), esc(c.fullName), esc(c.username), esc(c.temporaryPassword)].join(','));
  const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `acanexa_student_credentials_${label}_${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export const AdminStudentAccounts: React.FC = () => {
  const qc = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [batchSize, setBatchSize] = useState(200);
  const [lastCredentials, setLastCredentials] = useState<ProvisionedCredential[]>([]);

  const { data: summary, refetch: refetchSummary } = useQuery({
    queryKey: ['adminAccountsSummary'],
    queryFn: async () => {
      const res: any = await api.get('/admin/accounts/summary');
      return res.data;
    },
  });

  const { data: listData, isLoading: isListLoading } = useQuery({
    queryKey: ['adminAccountsList', search, filter, page],
    queryFn: async () => {
      const res: any = await api.get('/admin/accounts', {
        params: { search: search || undefined, filter, page, limit: 25 },
      });
      return res.data;
    },
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['adminAccountProvisionLogs'],
    queryFn: async () => {
      const res: any = await api.get('/admin/accounts/logs');
      return res.data || [];
    },
  });

  const provisionMutation = useMutation({
    mutationFn: async () => {
      const res: any = await api.post('/admin/accounts/provision', { batchSize });
      return res.data;
    },
    onSuccess: (res) => {
      setLastCredentials(res.credentials || []);
      toast.success(
        `Created ${res.createdCount} account(s) in ${res.durationMs}ms (${res.remainingWithoutAccount} remaining).`
      );
      qc.invalidateQueries({ queryKey: ['adminAccountsSummary'] });
      qc.invalidateQueries({ queryKey: ['adminAccountsList'] });
      qc.invalidateQueries({ queryKey: ['adminAccountProvisionLogs'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Batch provisioning failed.');
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (payload: { userId: string; isActive: boolean }) => {
      await api.patch(`/admin/accounts/${payload.userId}/status`, { isActive: payload.isActive });
    },
    onSuccess: () => {
      toast.success('Account status updated.');
      qc.invalidateQueries({ queryKey: ['adminAccountsSummary'] });
      qc.invalidateQueries({ queryKey: ['adminAccountsList'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update account status.');
    },
  });

  const items: any[] = listData?.items || [];
  const pagination = listData?.pagination || { page: 1, limit: 25, total: 0, totalPages: 0 };

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            Student Account Provisioning
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Scalable, retry-safe bulk provisioning with cryptographically secure temporary passwords and mandatory first-login change.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => { refetchSummary(); qc.invalidateQueries({ queryKey: ['adminAccountsList'] }); }}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Students', value: summary?.totalStudents ?? 0, icon: <Users className="w-4 h-4 text-primary-500" /> },
          { label: 'Login Accounts', value: summary?.totalStudentAccounts ?? 0, icon: <UserCheck className="w-4 h-4 text-emerald-500" /> },
          { label: 'Without Account', value: summary?.studentsWithoutAccounts ?? 0, icon: <UserPlus className="w-4 h-4 text-amber-500" /> },
          { label: 'Active / Inactive', value: `${summary?.activeAccounts ?? 0} / ${summary?.inactiveAccounts ?? 0}`, icon: <UserX className="w-4 h-4 text-sky-500" /> },
          { label: 'Failed Provisioning', value: summary?.totalFailedProvisioning ?? 0, icon: <AlertTriangle className="w-4 h-4 text-rose-500" /> },
        ].map((k) => (
          <div key={k.label} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{k.label}</p>
              {k.icon}
            </div>
            <p className="text-xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Bulk Provision Action Panel */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Bulk Account Provisioning</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Safe to re-run at any time. Existing accounts and passwords are never overwritten.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={batchSize}
              onChange={(e) => setBatchSize(Number(e.target.value))}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              {[50, 100, 200, 500, 1000].map((n) => (
                <option key={n} value={n}>Batch size: {n}</option>
              ))}
            </select>
            <Button
              variant="primary"
              isLoading={provisionMutation.isPending}
              disabled={(summary?.studentsWithoutAccounts ?? 0) === 0}
              onClick={() => provisionMutation.mutate()}
            >
              <UserPlus className="w-4 h-4 mr-1.5" /> Provision Next Batch
            </Button>
          </div>
        </div>

        {lastCredentials.length > 0 && (
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-amber-800 dark:text-amber-300">
              <p className="font-bold">
                {lastCredentials.length} temporary credential(s) generated!
              </p>
              <p className="mt-0.5">
                Download this CSV now—temporary passwords are stored only as bcrypt hashes in PostgreSQL and cannot be viewed again.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => downloadCredentialsCsv(lastCredentials, 'batch')}
            >
              <Download className="w-4 h-4 mr-1.5" /> Download Credentials CSV
            </Button>
          </div>
        )}
      </div>

      {/* Paginated Accounts Table */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'All' },
              { id: 'missing', label: 'Missing Account' },
              { id: 'provisioned', label: 'Provisioned' },
              { id: 'active', label: 'Active' },
              { id: 'inactive', label: 'Inactive' },
              { id: 'must_change_password', label: 'Temp Password' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => { setFilter(f.id); setPage(1); }}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                  filter === f.id
                    ? 'bg-primary-600 text-white border-primary-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); setSearch(searchInput.trim()); setPage(1); }}
            className="flex gap-2"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search HT / Name..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>
            <Button type="submit" size="sm" variant="outline">Search</Button>
          </form>
        </div>

        {isListLoading ? (
          <div className="h-32 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Hall Ticket</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Username</th>
                  <th className="px-4 py-3">Account Status</th>
                  <th className="px-4 py-3">Password</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No records match this filter.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item.studentId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono font-semibold text-primary-600 dark:text-primary-400">
                        {item.hallTicketNumber}
                      </td>
                      <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100 font-medium">{item.fullName}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-slate-300">{item.username || '—'}</td>
                      <td className="px-4 py-2.5">
                        {!item.userId ? (
                          <Badge variant="warning">Missing</Badge>
                        ) : item.isActive ? (
                          <Badge variant="success">Active</Badge>
                        ) : (
                          <Badge variant="danger">Inactive</Badge>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {!item.userId ? (
                          '—'
                        ) : item.mustChangePassword ? (
                          <Badge variant="warning">Change Required</Badge>
                        ) : (
                          <Badge variant="info">Updated</Badge>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {item.userId ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-[11px] py-1 px-2.5"
                            onClick={() => toggleStatusMutation.mutate({ userId: item.userId, isActive: !item.isActive })}
                          >
                            {item.isActive ? 'Disable' : 'Enable'}
                          </Button>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Use Bulk Provision</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <span className="text-xs text-slate-500 tabular-nums">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <Button size="sm" variant="outline" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        )}
      </div>

      {/* Provisioning Logs */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <History className="w-4 h-4 text-primary-500" /> Provisioning Run History
        </h3>
        {logs.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">No provisioning runs recorded yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-2.5">Mode</th>
                  <th className="px-4 py-2.5 text-right">Created</th>
                  <th className="px-4 py-2.5 text-right">Skipped</th>
                  <th className="px-4 py-2.5 text-right">Failed</th>
                  <th className="px-4 py-2.5 text-right">Duration</th>
                  <th className="px-4 py-2.5">By</th>
                  <th className="px-4 py-2.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.map((l: any) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5"><Badge variant="info">{l.mode}</Badge></td>
                    <td className="px-4 py-2.5 text-right font-semibold text-emerald-600 tabular-nums">{l.createdCount}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{l.skippedCount}</td>
                    <td className="px-4 py-2.5 text-right text-rose-600 tabular-nums">{l.failedCount}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{l.durationMs}ms</td>
                    <td className="px-4 py-2.5">{l.triggeredBy}</td>
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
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
