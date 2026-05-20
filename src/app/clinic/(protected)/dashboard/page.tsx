import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Calendar, Users, ClipboardList, MessageSquare, CheckCircle, Clock, UserPlus } from 'lucide-react'
import Link from 'next/link'
import { format } from 'date-fns'

export default async function ClinicDashboardPage() {
  console.log('[DASHBOARD] Rendering clinic dashboard page...')
  const supabase = await createClient()
  console.log('[DASHBOARD] Fetching user...')
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    console.log('[DASHBOARD] No user found, redirecting to login...')
    redirect('/clinic/login')
  }
  console.log('[DASHBOARD] User logged in:', user.email)

  const todayStr = new Date().toISOString().split('T')[0]
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const tomorrowStr = tomorrow.toISOString().split('T')[0]

  console.log('[DASHBOARD] Fetching database stats...')
  // Stats
  const [
    { count: totalPatients },
    { count: todayAppts },
    { count: pendingRequests },
    { count: unreadMessages },
  ] = await Promise.all([
    (async () => {
      console.log('[DASHBOARD] Fetching totalPatients...')
      const res = await supabase.from('patients').select('*', { count: 'exact', head: true })
      console.log('[DASHBOARD] Fetching totalPatients done:', res.count)
      return res
    })(),
    (async () => {
      console.log('[DASHBOARD] Fetching todayAppts...')
      const res = await supabase.from('appointments')
        .select('*', { count: 'exact', head: true })
        .gte('scheduled_at', todayStr)
        .lt('scheduled_at', tomorrowStr)
      console.log('[DASHBOARD] Fetching todayAppts done:', res.count)
      return res
    })(),
    supabase.from('appointment_requests')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'PENDING'),
    supabase.from('messages')
      .select('*', { count: 'exact', head: true })
      .eq('is_read', false)
      .eq('sender_type', 'customer'),
  ])

  // Today's appointments
  const { data: todayList } = await supabase
    .from('appointments')
    .select('*, patient:patients(first_name, last_name), dentist:staff!dentist_id(name)')
    .gte('scheduled_at', todayStr)
    .lt('scheduled_at', tomorrowStr)
    .order('scheduled_at', { ascending: true })
    .limit(8)

  // Latest booking requests
  const { data: requests } = await supabase
    .from('appointment_requests')
    .select('*, customer:customer_profiles(full_name, email)')
    .eq('status', 'PENDING')
    .order('created_at', { ascending: false })
    .limit(5)

  const stats = [
    { label: 'Total Patients', value: totalPatients ?? 0, icon: Users, color: 'from-blue-500 to-blue-700', glow: 'rgba(59,130,246,0.2)' },
    { label: "Today's Appointments", value: todayAppts ?? 0, icon: Calendar, color: 'from-teal-500 to-teal-700', glow: 'rgba(20,184,166,0.2)' },
    { label: 'Pending Requests', value: pendingRequests ?? 0, icon: ClipboardList, color: 'from-amber-500 to-orange-600', glow: 'rgba(245,158,11,0.2)' },
    { label: 'Unread Messages', value: unreadMessages ?? 0, icon: MessageSquare, color: 'from-violet-500 to-violet-700', glow: 'rgba(139,92,246,0.2)' },
  ]

  const statusColors: Record<string, string> = {
    SCHEDULED: 'badge-blue',
    CONFIRMED: 'badge-green',
    IN_PROGRESS: 'badge-teal',
    COMPLETED: 'badge-gray',
    CANCELLED: 'badge-red',
    NO_SHOW: 'badge-red',
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-slate-400 mt-1">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
        </div>
        <Link href="/clinic/patients/new" className="btn-primary">
          <UserPlus size={16} /> Add Patient
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="stat-card" style={{ boxShadow: `0 4px 24px ${s.glow}` }}>
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${s.color} flex items-center justify-center mb-3`}>
              <s.icon size={18} className="text-white" />
            </div>
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Today's appointments */}
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-bold text-lg">Today&apos;s Schedule</h2>
            <Link href="/clinic/calendar" className="text-sm text-blue-400 hover:text-blue-300">
              Full Calendar →
            </Link>
          </div>

          {!todayList || todayList.length === 0 ? (
            <div className="text-center py-10">
              <CheckCircle size={36} className="mx-auto text-emerald-700 mb-3" />
              <p className="text-slate-500">No appointments today.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {todayList.map((a: Record<string, unknown>) => {
                const patient = a.patient as Record<string, string> | null;
                const dentist = a.dentist as Record<string, string> | null;
                return (
                  <div key={a.id as string} className="flex items-center gap-3 p-3 rounded-xl"
                    style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
                    <div className="text-center shrink-0 w-12">
                      <p className="text-xs font-bold text-blue-400">
                        {format(new Date(a.scheduled_at as string), 'h:mm')}
                      </p>
                      <p className="text-xs text-slate-600">
                        {format(new Date(a.scheduled_at as string), 'a')}
                      </p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">
                        {patient ? `${patient.first_name} ${patient.last_name}` : 'Unknown'}
                      </p>
                      <p className="text-xs text-slate-500 capitalize">
                        {(a.appointment_type as string).replace('_', ' ').toLowerCase()}
                        {dentist && ` · Dr. ${dentist.name}`}
                      </p>
                    </div>
                    <span className={`badge ${statusColors[a.status as string] || 'badge-gray'} shrink-0`}>
                      {(a.status as string).replace('_', ' ')}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pending booking requests */}
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-bold text-lg">Pending Requests</h2>
            <Link href="/clinic/requests" className="text-sm text-blue-400 hover:text-blue-300">
              View all →
            </Link>
          </div>

          {!requests || requests.length === 0 ? (
            <div className="text-center py-10">
              <CheckCircle size={36} className="mx-auto text-emerald-700 mb-3" />
              <p className="text-slate-500">No pending requests.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((r: Record<string, unknown>) => {
                const customer = r.customer as Record<string, string> | null;
                return (
                  <div key={r.id as string} className="p-3 rounded-xl"
                    style={{ background: 'rgba(245,158,11,0.05)', border: '1px solid rgba(245,158,11,0.15)' }}>
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-sm">{customer?.full_name || 'Customer'}</p>
                      <span className="badge badge-yellow">PENDING</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 capitalize">
                      {(r.appointment_type as string).replace('_', ' ').toLowerCase()} ·{' '}
                      {format(new Date(r.preferred_date as string), 'MMM d')} at {r.preferred_time as string}
                    </p>
                    <Link
                      href={`/clinic/requests`}
                      className="text-xs text-blue-400 hover:text-blue-300 mt-2 flex items-center gap-1"
                    >
                      <Clock size={11} /> Review request
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
