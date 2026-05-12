import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { Filter, Activity } from 'lucide-react';
import { auditApi } from '../api/client';
import { RoleBadge } from '../components/RoleBadge';
import { AuditDiffViewer } from '../components/AuditDiffViewer';

const TABLES = ['patients', 'medical_history', 'appointments', 'treatment_notes', 'files', 'invoices', 'staff', 'dental_chart_entries'];
const ACTIONS = ['CREATE', 'UPDATE', 'DELETE'];
const ACTION_COLORS: Record<string, string> = {
  CREATE: 'badge-green',
  UPDATE: 'badge-blue',
  DELETE: 'badge-red',
};

export function AuditLogPage() {
  const [tableName, setTableName] = useState('');
  const [action, setAction] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['audit-log', tableName, action, dateFrom, dateTo, page],
    queryFn: () => auditApi.list({
      tableName: tableName || undefined,
      action: (action || undefined) as any,
      dateFrom: dateFrom ? new Date(dateFrom).toISOString() : undefined,
      dateTo: dateTo ? new Date(dateTo + 'T23:59:59').toISOString() : undefined,
      page,
      limit: 30,
    }),
    placeholderData: (prev) => prev,
  });

  const totalPages = Math.ceil((data?.total ?? 0) / 30);

  return (
    <div className="max-w-7xl mx-auto animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Activity className="w-6 h-6 text-brand-400" />
            Audit Log
          </h1>
          <p className="page-subtitle">{data?.total ?? 0} entries · Read-only system audit trail</p>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-6">
        <div className="flex items-center gap-2 mb-4 text-sm font-medium text-slate-300">
          <Filter className="w-4 h-4 text-brand-400" />
          Filters
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="form-group">
            <label className="label">Table</label>
            <select
              id="filter-table"
              className="select"
              value={tableName}
              onChange={(e) => { setTableName(e.target.value); setPage(1); }}
            >
              <option value="">All tables</option>
              {TABLES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="label">Action</label>
            <select
              id="filter-action"
              className="select"
              value={action}
              onChange={(e) => { setAction(e.target.value); setPage(1); }}
            >
              <option value="">All actions</option>
              {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="label">Date From</label>
            <input
              id="filter-date-from"
              type="date"
              className="input"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            />
          </div>
          <div className="form-group">
            <label className="label">Date To</label>
            <input
              id="filter-date-to"
              type="date"
              className="input"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
            />
          </div>
        </div>
        {(tableName || action || dateFrom || dateTo) && (
          <button
            onClick={() => { setTableName(''); setAction(''); setDateFrom(''); setDateTo(''); setPage(1); }}
            className="btn-ghost btn-sm mt-2 text-xs"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Log table */}
      <div className="table-container">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Performed By</th>
                <th>Action</th>
                <th>Table</th>
                <th>Record ID</th>
                <th>Diff</th>
              </tr>
            </thead>
            <tbody>
              {data?.data?.map((log: any) => (
                <tr key={log.id}>
                  <td className="text-xs font-mono text-slate-400 whitespace-nowrap">
                    {format(parseISO(log.performedAt), 'MMM d, HH:mm:ss')}
                  </td>
                  <td>
                    <div>
                      <p className="text-sm text-slate-200">{log.performedBy?.name}</p>
                      <RoleBadge role={log.performedBy?.role} />
                    </div>
                  </td>
                  <td>
                    <span className={ACTION_COLORS[log.action] ?? 'badge-gray'}>
                      {log.action}
                    </span>
                  </td>
                  <td className="font-mono text-xs text-slate-400">{log.tableName}</td>
                  <td className="font-mono text-xs text-slate-500 max-w-[120px] truncate" title={log.recordId}>
                    {log.recordId}
                  </td>
                  <td>
                    <AuditDiffViewer
                      before={log.beforeData}
                      after={log.afterData}
                      action={log.action}
                    />
                  </td>
                </tr>
              ))}
              {data?.data?.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-500">
                    No audit log entries match your filters
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-xs text-slate-500">Page {page} of {totalPages} · {data?.total} total entries</p>
          <div className="flex gap-2">
            <button disabled={page === 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary btn-sm" id="audit-prev">Previous</button>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="btn-secondary btn-sm" id="audit-next">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
