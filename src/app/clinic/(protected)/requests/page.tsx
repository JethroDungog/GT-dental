'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import { Check, X, Calendar, Clock, FileText } from 'lucide-react'
import { format } from 'date-fns'

type Request = {
  id: string
  appointment_type: string
  preferred_date: string
  preferred_time: string
  notes: string | null
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  created_at: string
  customer_id: string
  customer: { full_name: string; email: string; phone: string } | null
}

export default function RequestsPage() {
  const supabase = createClient()
  const [requests, setRequests] = useState<Request[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'>('PENDING')

  useEffect(() => {
    let active = true

    async function load() {
      let query = supabase
        .from('appointment_requests')
        .select('*, customer:customer_profiles(full_name, email, phone)')
        .order('created_at', { ascending: false })

      if (filter !== 'ALL') query = query.eq('status', filter)

      const { data, error } = await query
      if (!active) return
      if (!error) setRequests(data as Request[])
      setLoading(false)
    }

    load()

    return () => {
      active = false
    }
  }, [filter, supabase])

  async function updateStatus(id: string, status: 'APPROVED' | 'REJECTED') {
    const requestToApprove = requests.find(r => r.id === id)
    if (!requestToApprove) return

    try {
      // 1. Get current logged in staff user
      const { data: { user: currentUser } } = await supabase.auth.getUser()
      const { data: currentStaff } = await supabase
        .from('staff')
        .select('id')
        .eq('auth_user_id', currentUser?.id)
        .single()

      const staffId = currentStaff?.id

      if (status === 'APPROVED') {
        // 2. Query dentist/staff to assign
        const { data: dentists } = await supabase
          .from('staff')
          .select('id')
          .eq('is_active', true)
          .eq('role', 'DENTIST')

        let dentistId = dentists?.[0]?.id

        if (!dentistId) {
          // Fallback to any active staff (e.g. admin)
          const { data: anyStaff } = await supabase
            .from('staff')
            .select('id')
            .eq('is_active', true)
            .limit(1)
          
          dentistId = anyStaff?.[0]?.id
        }

        if (!dentistId) {
          toast.error('No active staff/dentist found in the system to assign.')
          return
        }

        // 3. Find or create patient record for customer
        const { data: customerProfile } = await supabase
          .from('customer_profiles')
          .select('patient_id, full_name, email, phone')
          .eq('id', requestToApprove.customer_id)
          .single()

        let patientId = customerProfile?.patient_id

        if (!patientId) {
          // Check if there is an existing patient record matching this customer profile
          const { data: existingPatients } = await supabase
            .from('patients')
            .select('id')
            .eq('customer_profile_id', requestToApprove.customer_id)
            .limit(1)

          if (existingPatients && existingPatients.length > 0) {
            patientId = existingPatients[0].id
          } else {
            // Auto create patient profile
            const nameParts = (customerProfile?.full_name || 'Customer').trim().split(/\s+/)
            const firstName = nameParts[0] || 'Customer'
            const lastName = nameParts.slice(1).join(' ') || 'Patient'

            const { data: newPatient, error: patientError } = await supabase
              .from('patients')
              .insert({
                first_name: firstName,
                last_name: lastName,
                email: customerProfile?.email,
                phone: customerProfile?.phone || '0000000000',
                date_of_birth: '2000-01-01',
                sex: 'OTHER',
                customer_profile_id: requestToApprove.customer_id
              })
              .select()
              .single()

            if (patientError) {
              console.error('Patient creation error:', patientError)
              toast.error('Failed to auto-create patient profile.')
              return
            }
            patientId = newPatient.id
          }

          // Link customer profile to the patient profile
          await supabase
            .from('customer_profiles')
            .update({ patient_id: patientId })
            .eq('id', requestToApprove.customer_id)
        }

        // 4. Create appointment
        let scheduledAtStr = `${requestToApprove.preferred_date}T${requestToApprove.preferred_time}`
        if (requestToApprove.preferred_time.split(':').length === 2) {
          scheduledAtStr += ':00'
        }
        const scheduledAt = new Date(scheduledAtStr).toISOString()

        const { data: newAppt, error: apptError } = await supabase
          .from('appointments')
          .insert({
            patient_id: patientId,
            dentist_id: dentistId,
            scheduled_at: scheduledAt,
            appointment_type: requestToApprove.appointment_type as 'CONSULTATION' | 'CLEANING' | 'EXTRACTION' | 'FILLING' | 'XRAY' | 'FOLLOWUP' | 'ROOT_CANAL' | 'CROWN_BRIDGE' | 'OTHER',
            notes: requestToApprove.notes,
            status: 'SCHEDULED',
            created_by: staffId
          })
          .select()
          .single()

        if (apptError) {
          console.error('Appointment creation error:', apptError)
          toast.error('Failed to create appointment.')
          return
        }

        // 5. Update appointment request
        const { error: requestError } = await supabase
          .from('appointment_requests')
          .update({
            status: 'APPROVED',
            appointment_id: newAppt.id,
            reviewed_by: staffId,
            updated_at: new Date().toISOString()
          })
          .eq('id', id)

        if (requestError) {
          console.error(requestError)
          toast.error('Failed to link request with appointment.')
          return
        }

        toast.success('Request approved and appointment created!')
      } else {
        // REJECTED
        const { error: requestError } = await supabase
          .from('appointment_requests')
          .update({
            status: 'REJECTED',
            reviewed_by: staffId,
            updated_at: new Date().toISOString()
          })
          .eq('id', id)

        if (requestError) {
          console.error(requestError)
          toast.error('Failed to reject request.')
          return
        }

        toast.success('Request rejected.')
      }

      // Update state locally
      setRequests((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status } : r))
      )
    } catch (err) {
      console.error(err)
      toast.error('An error occurred while updating request status.')
    }
  }

  const statusColors = {
    PENDING: 'badge-yellow',
    APPROVED: 'badge-green',
    REJECTED: 'badge-red',
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Booking Requests</h1>
          <p className="text-slate-400 mt-1">Review and approve customer appointment requests.</p>
        </div>
        <div className="flex items-center gap-2">
          {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                filter === f
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/30'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-20">
          <div className="spinner" />
        </div>
      )}

      {!loading && requests.length === 0 && (
        <div className="glass-card p-12 text-center">
          <Calendar size={40} className="mx-auto text-slate-700 mb-4" />
          <p className="text-slate-500">No {filter !== 'ALL' ? filter.toLowerCase() : ''} requests found.</p>
        </div>
      )}

      <div className="space-y-4">
        {requests.map((r) => (
          <div key={r.id} className="glass-card p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-3 flex-1">
                {/* Customer */}
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-600 to-violet-800 flex items-center justify-center text-sm font-bold">
                    {r.customer?.full_name?.charAt(0) || '?'}
                  </div>
                  <div>
                    <p className="font-semibold">{r.customer?.full_name || 'Unknown'}</p>
                    <p className="text-xs text-slate-500">{r.customer?.email} · {r.customer?.phone}</p>
                  </div>
                  <span className={`badge ${statusColors[r.status]} ml-auto`}>{r.status}</span>
                </div>

                {/* Details */}
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {[
                    { icon: FileText, label: 'Service', value: r.appointment_type.replace('_', ' ') },
                    { icon: Calendar, label: 'Date', value: format(new Date(r.preferred_date), 'MMM d, yyyy') },
                    { icon: Clock, label: 'Time', value: r.preferred_time },
                  ].map((d) => (
                    <div key={d.label} className="flex items-center gap-2 p-2.5 rounded-xl"
                      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
                      <d.icon size={14} className="text-slate-500 shrink-0" />
                      <div>
                        <p className="text-xs text-slate-600">{d.label}</p>
                        <p className="text-sm font-medium capitalize">{d.value.toLowerCase()}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {r.notes && (
                  <div className="p-3 rounded-xl text-sm text-slate-400"
                    style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-subtle)' }}>
                    <p className="text-xs text-slate-600 mb-1">Notes from patient:</p>
                    {r.notes}
                  </div>
                )}

                <p className="text-xs text-slate-600">
                  Submitted {format(new Date(r.created_at), 'MMM d, yyyy \'at\' h:mm a')}
                </p>
              </div>

              {/* Actions */}
              {r.status === 'PENDING' && (
                <div className="flex flex-col gap-2 shrink-0">
                  <button
                    onClick={() => updateStatus(r.id, 'APPROVED')}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-emerald-400 hover:bg-emerald-400/10 transition-all"
                    style={{ border: '1px solid rgba(52,211,153,0.2)' }}
                  >
                    <Check size={15} /> Approve
                  </button>
                  <button
                    onClick={() => updateStatus(r.id, 'REJECTED')}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-red-400 hover:bg-red-400/10 transition-all"
                    style={{ border: '1px solid rgba(248,113,113,0.2)' }}
                  >
                    <X size={15} /> Reject
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
