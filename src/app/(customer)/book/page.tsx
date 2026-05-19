'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import { Calendar, Clock, FileText, ChevronRight, AlertCircle } from 'lucide-react'

const APPOINTMENT_TYPES = [
  { value: 'CONSULTATION', label: 'Consultation' },
  { value: 'CLEANING', label: 'Cleaning / Prophylaxis' },
  { value: 'EXTRACTION', label: 'Tooth Extraction' },
  { value: 'FILLING', label: 'Tooth Filling' },
  { value: 'XRAY', label: 'X-Ray' },
  { value: 'FOLLOWUP', label: 'Follow-up Visit' },
  { value: 'ROOT_CANAL', label: 'Root Canal Treatment' },
  { value: 'CROWN_BRIDGE', label: 'Crown / Bridge' },
  { value: 'OTHER', label: 'Other / Not Sure' },
]

const TIME_SLOTS = [
  '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
  '11:00', '11:30', '13:00', '13:30', '14:00', '14:30',
  '15:00', '15:30', '16:00', '16:30',
]

export default function BookPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(1)
  const [form, setForm] = useState({
    appointment_type: '',
    preferred_date: '',
    preferred_time: '',
    notes: '',
  })

  // Minimum date = tomorrow
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const minDate = tomorrow.toISOString().split('T')[0]

  async function handleSubmit() {
    setLoading(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      router.push('/login')
      return
    }

    const { error } = await supabase.from('appointment_requests').insert({
      customer_id: user.id,
      appointment_type: form.appointment_type,
      preferred_date: form.preferred_date,
      preferred_time: form.preferred_time + ':00',
      notes: form.notes || null,
    })

    if (error) {
      toast.error('Failed to submit request. Please try again.')
      setLoading(false)
      return
    }

    toast.success('Appointment request submitted! We\'ll confirm it shortly.')
    router.push('/dashboard')
  }

  return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <div className="mb-8">
        <h1 className="text-2xl font-bold">Book an Appointment</h1>
        <p className="text-slate-400 mt-1">Request your preferred date and time. Our team will confirm within 24 hours.</p>
      </div>

      {/* Progress */}
      <div className="flex items-center gap-3 mb-8">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
              step >= s
                ? 'bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-lg'
                : 'text-slate-500'
            }`}
              style={step < s ? { background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border-default)' } : {}}>
              {step > s ? '✓' : s}
            </div>
            {s < 3 && (
              <div className={`h-px flex-1 w-12 transition-all ${step > s ? 'bg-blue-500' : 'bg-slate-700'}`} />
            )}
          </div>
        ))}
        <div className="ml-2 text-sm text-slate-500">
          {step === 1 && 'Choose service'}
          {step === 2 && 'Pick date & time'}
          {step === 3 && 'Confirm details'}
        </div>
      </div>

      <div className="glass-card p-8">
        {/* Step 1: Service type */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-bold text-lg mb-4">What service do you need?</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {APPOINTMENT_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setForm({ ...form, appointment_type: t.value })}
                  className={`p-4 rounded-xl text-left transition-all text-sm font-medium ${
                    form.appointment_type === t.value
                      ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                  style={{
                    border: form.appointment_type === t.value
                      ? '1px solid rgb(59,130,246)'
                      : '1px solid var(--border-default)',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              className="btn-primary w-full mt-4"
              disabled={!form.appointment_type}
              onClick={() => setStep(2)}
            >
              Next: Choose Date & Time <ChevronRight size={16} />
            </button>
          </div>
        )}

        {/* Step 2: Date & Time */}
        {step === 2 && (
          <div className="space-y-6">
            <h2 className="font-bold text-lg">Choose your preferred date & time</h2>

            <div>
              <label className="form-label">Preferred Date</label>
              <input
                type="date"
                min={minDate}
                value={form.preferred_date}
                onChange={(e) => setForm({ ...form, preferred_date: e.target.value })}
                className="input-field"
              />
              <p className="text-xs text-slate-600 mt-1.5 flex items-center gap-1">
                <AlertCircle size={12} /> Weekends may have limited availability.
              </p>
            </div>

            <div>
              <label className="form-label">Preferred Time</label>
              <div className="grid grid-cols-4 gap-2">
                {TIME_SLOTS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setForm({ ...form, preferred_time: t })}
                    className={`py-2 rounded-lg text-sm font-medium transition-all ${
                      form.preferred_time === t
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:bg-white/5'
                    }`}
                    style={{
                      border: form.preferred_time === t
                        ? '1px solid rgb(59,130,246)'
                        : '1px solid var(--border-subtle)',
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="form-label">Additional Notes (optional)</label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Describe your concern, symptoms, or any special requests..."
                rows={3}
                className="input-field resize-none"
              />
            </div>

            <div className="flex gap-3">
              <button className="btn-secondary flex-1" onClick={() => setStep(1)}>Back</button>
              <button
                className="btn-primary flex-1"
                disabled={!form.preferred_date || !form.preferred_time}
                onClick={() => setStep(3)}
              >
                Review Request <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Review */}
        {step === 3 && (
          <div className="space-y-6">
            <h2 className="font-bold text-lg">Review your request</h2>

            <div className="space-y-3">
              {[
                {
                  icon: FileText,
                  label: 'Service',
                  value: APPOINTMENT_TYPES.find((t) => t.value === form.appointment_type)?.label,
                },
                {
                  icon: Calendar,
                  label: 'Preferred Date',
                  value: new Date(form.preferred_date + 'T00:00').toLocaleDateString('en-PH', {
                    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                  }),
                },
                { icon: Clock, label: 'Preferred Time', value: form.preferred_time },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-4 p-4 rounded-xl"
                  style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center shrink-0">
                    <item.icon size={16} className="text-white" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">{item.label}</p>
                    <p className="font-medium text-sm">{item.value}</p>
                  </div>
                </div>
              ))}
              {form.notes && (
                <div className="p-4 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
                  <p className="text-xs text-slate-500 mb-1">Notes</p>
                  <p className="text-sm">{form.notes}</p>
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl text-sm"
              style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)', color: '#93c5fd' }}>
              Our team will review your request and confirm your appointment via your account and email within 24 hours.
            </div>

            <div className="flex gap-3">
              <button className="btn-secondary flex-1" onClick={() => setStep(2)}>Back</button>
              <button className="btn-primary flex-1" onClick={handleSubmit} disabled={loading}>
                {loading ? <span className="spinner" /> : 'Submit Request'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
