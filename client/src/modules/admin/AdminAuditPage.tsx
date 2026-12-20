import { useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';

interface AuditRow {
  id: string;
  actor_name: string | null;
  actor_email: string | null;
  actor_role: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

export function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ auditLogs: AuditRow[] }>('/api/admin/audit-logs?limit=100')
      .then((res) => setLogs(res.auditLogs))
      .catch((err: Error) => setError(err.message));
  }, []);

  const filtered = logs.filter((l) => {
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return (
      l.action.toLowerCase().includes(q) ||
      l.resource_type.toLowerCase().includes(q) ||
      (l.actor_email ?? '').toLowerCase().includes(q) ||
      (l.actor_role ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Audit Logs</h1>
          <p className="text-sm text-slate-600">
            Immutable governance trail of authentication, verification, and price moderation.
          </p>
        </div>
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter action, role, or email..."
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs w-64 focus:border-teal-600 focus:outline-none"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Summary</th>
              <th className="px-4 py-3">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-medium text-slate-900">
                  {row.actor_name || row.actor_email || 'System'}
                </td>
                <td className="px-4 py-3">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                    {row.actor_role || 'system'}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-teal-800">{row.action}</td>
                <td className="px-4 py-3 text-slate-700">
                  {row.resource_type}
                  {row.resource_id ? ` (${row.resource_id.slice(0, 8)})` : ''}
                </td>
                <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                  {JSON.stringify(row.metadata_json)}
                </td>
                <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                  {new Date(row.created_at).toLocaleString()}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No audit events found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
