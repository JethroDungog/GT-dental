import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { FileText, Calendar, DollarSign, Activity } from 'lucide-react'
import { format } from 'date-fns'

export default async function CustomerProfilePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('customer_profiles')
    .select('patient_id')
    .eq('id', user.id)
    .single()

  const patientId = profile?.patient_id

  if (!patientId) {
    return (
      <div className="animate-fade-in text-center py-20">
        <Activity size={48} className="mx-auto text-slate-700 mb-4" />
        <h1 className="text-2xl font-bold mb-2">No Records Yet</h1>
        <p className="text-slate-400">
          Your account is not linked to a patient record. After your first visit, 
          our staff will link your account so you can view your history.
        </p>
      </div>
    )
  }

  const [
    { data: appts },
    { data: invoices },
    { data: notes }
  ] = await Promise.all([
    supabase
      .from('appointments')
      .select('id, scheduled_at, appointment_type, status, dentist:staff(name)')
      .eq('patient_id', patientId)
      .order('scheduled_at', { ascending: false })
      .limit(10),
    supabase
      .from('invoices')
      .select('*')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('treatment_notes')
      .select('*, authored_by:staff(name)')
      .eq('patient_id', patientId)
      .eq('is_internal_only', false)
      .order('created_at', { ascending: false })
      .limit(10)
  ])

  const statusColors: Record<string, string> = {
    DRAFT: 'badge-gray',
    ISSUED: 'badge-blue',
    PAID: 'badge-green',
    CANCELLED: 'badge-red',
    SCHEDULED: 'badge-blue',
    COMPLETED: 'badge-gray'
  }

  return (
    <div className="animate-fade-in space-y-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">My Records</h1>
        <p className="text-slate-400 mt-1">View your dental history and invoices.</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="space-y-6">
          {/* Appointments History */}
          <div className="glass-card p-6">
            <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
              <Calendar size={18} className="text-blue-400" /> Appointment History
            </h2>
            {!appts?.length ? (
              <p className="text-sm text-slate-500">No appointments found.</p>
            ) : (
              <div className="space-y-3">
                {appts.map(a => {
                  const dentistObj = a.dentist as unknown as Record<string, string> | null;
                  return (
                    <div key={a.id} className="p-3 rounded-xl flex items-center justify-between"
                      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
                      <div>
                        <p className="font-medium text-sm capitalize">{a.appointment_type.replace('_', ' ')}</p>
                        <p className="text-xs text-slate-500">
                          {format(new Date(a.scheduled_at), 'MMM d, yyyy')}
                          {dentistObj && ` · Dr. ${dentistObj.name}`}
                        </p>
                      </div>
                      <span className={`badge ${statusColors[a.status] || 'badge-gray'}`}>
                        {a.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Invoices */}
          <div className="glass-card p-6">
            <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
              <DollarSign size={18} className="text-emerald-400" /> Invoices
            </h2>
            {!invoices?.length ? (
              <p className="text-sm text-slate-500">No invoices found.</p>
            ) : (
              <div className="space-y-3">
                {invoices.map(inv => (
                  <div key={inv.id} className="p-3 rounded-xl flex items-center justify-between"
                    style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
                    <div>
                      <p className="font-medium text-sm">Invoice #{inv.id.slice(0, 8)}</p>
                      <p className="text-xs text-slate-500">
                        {format(new Date(inv.created_at), 'MMM d, yyyy')}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-sm">{inv.currency} {inv.total_amount}</p>
                      <span className={`badge mt-1 ${statusColors[inv.status] || 'badge-gray'}`}>
                        {inv.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Treatment Notes */}
        <div>
          <div className="glass-card p-6">
            <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
              <FileText size={18} className="text-violet-400" /> Clinical Notes
            </h2>
            {!notes?.length ? (
              <p className="text-sm text-slate-500">No clinical notes available.</p>
            ) : (
              <div className="space-y-4">
                {notes.map(note => {
                  const authorObj = note.authored_by as unknown as Record<string, string> | null;
                  return (
                    <div key={note.id} className="p-4 rounded-xl"
                      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs text-slate-500">
                          {format(new Date(note.created_at), 'MMM d, yyyy')}
                          {authorObj && ` by Dr. ${authorObj.name}`}
                        </p>
                      </div>
                      <p className="text-sm whitespace-pre-wrap leading-relaxed">{note.content}</p>
                      
                      {note.tooth_numbers && note.tooth_numbers.length > 0 && (
                        <div className="mt-3 flex gap-2 flex-wrap">
                          {note.tooth_numbers.map((num: number) => (
                            <span key={num} className="badge badge-gray">Tooth {num}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
