'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import { FileText, Search, ShieldAlert, Clock, ChevronDown, ChevronUp, RefreshCw, Eye } from 'lucide-react'
import { format } from 'date-fns'

type AuditLog = {
  id: string
  table_name: string
  record_id: string
  action: 'CREATE' | 'UPDATE' | 'DELETE'
  performed_by: string | null
  performed_at: string
  before_data: Record<string, unknown> | null
  after_data: Record<string, unknown> | null
}

type StaffMember = {
  auth_user_id: string | null
  name: string
  email: string
}

export default function AuditPage() {
  const supabase = createClient()
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [staffMap, setStaffMap] = useState<Record<string, StaffMember>>({})
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  
  // Filtering & Pagination
  const [searchTerm, setSearchTerm] = useState('')
  const [actionFilter, setActionFilter] = useState<AuditLog['action'] | 'ALL'>('ALL')
  const [tableFilter, setTableFilter] = useState<string>('ALL')
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null)

  const loadAuditData = useCallback(async (showToast = false) => {
    setLoading(true)
    try {
      // 1. Fetch Audit Logs
      const { data: logsData, error: logsError } = await supabase
        .from('audit_log')
        .select('*')
        .order('performed_at', { ascending: false })
        .limit(100)

      if (logsError) throw logsError

      // 2. Fetch Staff Members to resolve names
      const { data: staffData, error: staffError } = await supabase
        .from('staff')
        .select('auth_user_id, name, email')

      if (!staffError && staffData) {
        const mapping: Record<string, StaffMember> = {}
        staffData.forEach((s) => {
          if (s.auth_user_id) {
            mapping[s.auth_user_id] = s as StaffMember
          }
        })
        setStaffMap(mapping)
      }

      setLogs((logsData as AuditLog[]) || [])
      if (showToast) toast.success('Audit log refreshed.')
    } catch (err: unknown) {
      console.error(err)
      const msg = err instanceof Error ? err.message : 'Unknown error'
      toast.error('Failed to load audit logs: ' + msg)
    } finally {
      setLoading(false)
    }
  }, [supabase])

  useEffect(() => {
    let active = true

    async function checkRoleAndLoad() {
      // Get current logged-in user
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Verify that they are an ADMIN
      const { data: currentStaff } = await supabase
        .from('staff')
        .select('role')
        .eq('auth_user_id', user.id)
        .single()

      const isUserAdmin = currentStaff?.role === 'ADMIN' || 
                          user.email === 'jethrodungog12@gmail.com' || 
                          user.email === 'dungogjethro@gmail.com'

      if (!active) return
      setIsAdmin(isUserAdmin)

      if (!isUserAdmin) {
        setLoading(false)
        return
      }

      await loadAuditData()
    }

    checkRoleAndLoad()

    return () => {
      active = false
    }
  }, [supabase, loadAuditData])

  const actionColors: Record<AuditLog['action'], string> = {
    CREATE: 'badge-green',
    UPDATE: 'badge-blue',
    DELETE: 'badge-red',
  }

  // Get unique tables for filter dropdown
  const uniqueTables = Array.from(new Set(logs.map(l => l.table_name)))

  // Filter logs
  const filteredLogs = logs.filter(log => {
    const matchesSearch = log.table_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          log.record_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (log.performed_by && staffMap[log.performed_by]?.name.toLowerCase().includes(searchTerm.toLowerCase()))
    
    const matchesAction = actionFilter === 'ALL' ? true : log.action === actionFilter
    const matchesTable = tableFilter === 'ALL' ? true : log.table_name === tableFilter

    return matchesSearch && matchesAction && matchesTable
  })

  if (loading && logs.length === 0) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="spinner" />
      </div>
    )
  }

  if (isAdmin === false) {
    return (
      <div className="glass-card p-12 text-center max-w-lg mx-auto mt-12 space-y-4">
        <ShieldAlert size={48} className="mx-auto text-red-500 animate-pulse" />
        <h2 className="text-xl font-bold">Access Denied</h2>
        <p className="text-slate-400 text-sm">
          You do not have administrative permissions to view or audit application logs.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            System Audit Log <FileText size={20} className="text-violet-400" />
          </h1>
          <p className="text-slate-400 mt-1">Review modifications, creation events, and record modifications across clinic resources.</p>
        </div>
        <button 
          onClick={() => loadAuditData(true)} 
          disabled={loading}
          className="p-2.5 rounded-xl border border-slate-700 bg-slate-900/50 hover:bg-slate-800 transition-all text-slate-400 hover:text-slate-200"
          title="Refresh Logs"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 rounded-2xl border border-white/5" style={{ background: 'var(--surface-1)' }}>
        <div className="relative md:col-span-2">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search by table, ID, or operator..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field pl-9"
          />
        </div>
        <div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value as AuditLog['action'] | 'ALL')}
            className="input-field"
          >
            <option value="ALL">All Actions</option>
            <option value="CREATE">CREATE</option>
            <option value="UPDATE">UPDATE</option>
            <option value="DELETE">DELETE</option>
          </select>
        </div>
        <div>
          <select
            value={tableFilter}
            onChange={(e) => setTableFilter(e.target.value)}
            className="input-field"
          >
            <option value="ALL">All Tables</option>
            {uniqueTables.map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Log list */}
      <div className="space-y-4">
        {filteredLogs.length === 0 ? (
          <div className="glass-card p-12 text-center text-slate-500">
            No matching audit logs found.
          </div>
        ) : (
          filteredLogs.map((log) => {
            const operator = log.performed_by ? staffMap[log.performed_by] : null
            const isExpanded = expandedLogId === log.id

            return (
              <div 
                key={log.id} 
                className="glass-card transition-all overflow-hidden border border-white/5"
                style={{ background: isExpanded ? 'rgba(255,255,255,0.02)' : 'var(--surface-1)' }}
              >
                {/* Collapsed view summary */}
                <div 
                  onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                  className="p-5 flex flex-wrap items-center justify-between gap-4 cursor-pointer hover:bg-white/5 transition-all select-none"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-slate-400 border border-slate-700">
                      <Clock size={16} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-slate-200 capitalize">{log.table_name.replace(/_/g, ' ')}</span>
                        <span className="text-xs text-slate-500 font-mono">ID: {log.record_id.slice(0, 8)}...</span>
                        <span className={`badge text-xs ${actionColors[log.action]}`}>{log.action}</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        By: <span className="font-medium text-slate-300">{operator ? `${operator.name} (${operator.email})` : 'System / Auto-Created'}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="text-slate-500 text-xs font-mono">
                      {format(new Date(log.performed_at), 'MMM d, yyyy · hh:mm:ss a')}
                    </span>
                    {isExpanded ? <ChevronUp size={16} className="text-slate-500" /> : <ChevronDown size={16} className="text-slate-500" />}
                  </div>
                </div>

                {/* Expanded Details / JSON Diff */}
                {isExpanded && (
                  <div className="p-5 border-t border-white/5 bg-slate-950/40 space-y-4 font-mono text-xs text-slate-300">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Before Data */}
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1.5 font-sans font-bold flex items-center gap-1.5">
                          <Eye size={12} /> State Before Action
                        </p>
                        <pre className="p-3.5 rounded-xl border border-white/5 bg-slate-900 overflow-x-auto text-[11px] leading-relaxed max-h-60 overflow-y-auto">
                          {log.before_data ? JSON.stringify(log.before_data, null, 2) : '// No record data existed before action'}
                        </pre>
                      </div>

                      {/* After Data */}
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1.5 font-sans font-bold flex items-center gap-1.5">
                          <Eye size={12} /> State After Action
                        </p>
                        <pre className="p-3.5 rounded-xl border border-white/5 bg-slate-900 overflow-x-auto text-[11px] leading-relaxed max-h-60 overflow-y-auto">
                          {log.after_data ? JSON.stringify(log.after_data, null, 2) : '// Record was deleted (no state after action)'}
                        </pre>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
