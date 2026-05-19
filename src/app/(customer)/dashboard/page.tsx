import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Calendar, MessageCircle, FileText, Clock, ChevronRight, CheckCircle2, AlertCircle } from 'lucide-react'
import Link from 'next/link'
import { format } from 'date-fns'

export default async function CustomerDashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('customer_profiles')
    .select('*, patient:patients(id, first_name, last_name)')
    .eq('id', user.id)
    .single()

  // Appointment requests
  const { data: requests } = await supabase
    .from('appointment_requests')
    .select('*')
    .eq('customer_id', user.id)
    .order('created_at', { ascending: false })
    .limit(5)

  // Upcoming appointments (if linked to patient)
  const patientId = profile?.patient_id
  const { data: appointments } = patientId
    ? await supabase
        .from('appointments')
        .select('*, dentist:staff(name)')
        .eq('patient_id', patientId)
        .gte('scheduled_at', new Date().toISOString())
        .order('scheduled_at', { ascending: true })
        .limit(3)
    : { data: null }

  // Unread messages count
  const { count: unreadCount } = await supabase
    .from('messages')
    .select('*', { count: 'exact', head: true })
    .eq('customer_id', user.id)
    .eq('is_read', false)
    .eq('sender_type', 'staff')

  const firstName = profile?.full_name?.split(' ')[0] || 'there'
  const isLinked = !!profile?.patient_id

  const statusColors: Record<string, string> = {
    PENDING:  'badge-yellow',
    APPROVED: 'badge-green',
    REJECTED: 'badge-red',
  }

  const apptStatusColors: Record<string, string> = {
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
      <div>
        <h1 className="text-2xl font-bold">Good morning, {firstName}! 👋</h1>
        <p className="text-slate-400 mt-1">Here&apos;s your dental care overview.</p>
      </div>

      {/* Not linked banner */}
      {!isLinked && (
        <div className="flex items-start gap-3 p-4 rounded-xl text-sm"
          style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)', color: '#fde047' }}>
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Your account isn't linked to a patient record yet.</p>
            <p className="text-amber-400/70 mt-0.5">Book an appointment and our team will link your account after your first visit.</p>
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { href: '/book', icon: Calendar, label: 'Book Appointment', color: 'from-blue-500 to-blue-700', glow: 'rgba(59,130,246,0.25)' },
          { href: '/messages', icon: MessageCircle, label: `Messages${unreadCount ? ` (${unreadCount})` : ''}`, color: 'from-teal-500 to-teal-700', glow: 'rgba(20,184,166,0.25)' },
          { href: '/profile', icon: FileText, label: 'My Records', color: 'from-violet-500 to-violet-700', glow: 'rgba(139,92,246,0.25)' },
          { href: '/book', icon: Clock, label: 'Upcoming', color: 'from-amber-500 to-orange-600', glow: 'rgba(245,158,11,0.25)' },
        ].map((a) => (
          <Link key={a.label} href={a.href}
            className="glass-card p-4 flex flex-col items-center text-center gap-3 hover:scale-[1.03] transition-transform"
            style={{ boxShadow: `0 4px 20px ${a.glow}` }}>
            <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${a.color} flex items-center justify-center`}>
              <a.icon size={20} className="text-white" />
            </div>
            <span className="text-sm font-medium leading-tight">{a.label}</span>
          </Link>
        ))}
      </div>

      {/* Upcoming appointments */}
      {appointments && appointments.length > 0 && (
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-lg">Upcoming Appointments</h2>
            <Link href="/profile" className="text-sm text-blue-400 hover:text-blue-300 flex items-center gap-1">
              View all <ChevronRight size={14} />
            </Link>
          </div>
          <div className="space-y-3">
            {appointments.map((a: Record<string, unknown>) => {
              const dentistObj = a.dentist as Record<string, string> | null;
              return (
                <div key={a.id as string} className="flex items-center justify-between p-3 rounded-xl"
                  style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center">
                      <Calendar size={16} className="text-white" />
                    </div>
                    <div>
                      <p className="font-medium text-sm capitalize">{(a.appointment_type as string).replace('_', ' ').toLowerCase()}</p>
                      <p className="text-xs text-slate-500">
                        {format(new Date(a.scheduled_at as string), 'MMM d, yyyy • h:mm a')}
                        {dentistObj && ` · Dr. ${dentistObj.name}`}
                      </p>
                    </div>
                  </div>
                  <span className={`badge ${apptStatusColors[a.status as string] || 'badge-gray'}`}>
                    {(a.status as string).replace('_', ' ')}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Appointment requests */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-lg">Booking Requests</h2>
          <Link href="/book" className="btn-primary text-sm px-4 py-2">
            <Calendar size={14} /> New Request
          </Link>
        </div>

        {!requests || requests.length === 0 ? (
          <div className="text-center py-10">
            <Calendar size={36} className="mx-auto text-slate-700 mb-3" />
            <p className="text-slate-500">No appointment requests yet.</p>
            <p className="text-sm text-slate-600 mt-1">Book your first appointment above.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((r: Record<string, unknown>) => (
              <div key={r.id as string} className="flex items-center justify-between p-3 rounded-xl"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
                <div>
                  <p className="font-medium text-sm capitalize">{(r.appointment_type as string).replace('_', ' ').toLowerCase()}</p>
                  <p className="text-xs text-slate-500">
                    Requested for {format(new Date(r.preferred_date as string), 'MMM d, yyyy')} at {r.preferred_time as string}
                  </p>
                </div>
                <span className={`badge ${statusColors[r.status as string] || 'badge-gray'}`}>
                  {r.status as string}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
