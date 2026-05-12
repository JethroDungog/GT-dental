import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface AuditDiffViewerProps {
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
}

function renderValue(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'object') return JSON.stringify(v, null, 2);
  return String(v);
}

export function AuditDiffViewer({ before, after, action }: AuditDiffViewerProps) {
  const [expanded, setExpanded] = useState(false);

  const allKeys = new Set([
    ...Object.keys(before ?? {}),
    ...Object.keys(after ?? {}),
  ]);

  // For CREATE: show all after fields; DELETE: show all before fields
  const changedKeys = action === 'UPDATE'
    ? [...allKeys].filter(
        (k) => JSON.stringify((before ?? {})[k]) !== JSON.stringify((after ?? {})[k])
      )
    : [...allKeys];

  return (
    <div className="mt-2">
      <button
        onClick={() => setExpanded((e) => !e)}
        className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors"
      >
        {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        {expanded ? 'Hide' : 'Show'} diff ({changedKeys.length} field{changedKeys.length !== 1 ? 's' : ''})
      </button>

      {expanded && (
        <div className="mt-2 overflow-x-auto rounded-lg border border-surface-border">
          <table className="w-full text-xs font-mono">
            <thead>
              <tr className="bg-surface-card/50">
                <th className="px-3 py-2 text-left text-slate-400 w-32">Field</th>
                {action !== 'CREATE' && (
                  <th className="px-3 py-2 text-left text-red-400">Before</th>
                )}
                {action !== 'DELETE' && (
                  <th className="px-3 py-2 text-left text-emerald-400">After</th>
                )}
              </tr>
            </thead>
            <tbody>
              {changedKeys.map((key) => (
                <tr key={key} className="border-t border-surface-border/50">
                  <td className="px-3 py-2 text-slate-400 font-semibold">{key}</td>
                  {action !== 'CREATE' && (
                    <td className="px-3 py-2 text-red-300 max-w-xs truncate">
                      <pre className="whitespace-pre-wrap break-all">
                        {renderValue((before ?? {})[key])}
                      </pre>
                    </td>
                  )}
                  {action !== 'DELETE' && (
                    <td className="px-3 py-2 text-emerald-300 max-w-xs truncate">
                      <pre className="whitespace-pre-wrap break-all">
                        {renderValue((after ?? {})[key])}
                      </pre>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
