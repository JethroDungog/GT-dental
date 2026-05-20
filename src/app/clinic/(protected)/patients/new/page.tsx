'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import { User, Phone, Mail, MapPin, Calendar, Users, ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'

type Customer = {
  id: string
  full_name: string
  email: string
  phone: string
}

export default function NewPatientPage() {
  const router = useRouter()
  const supabase = createClient()

  const [customers, setCustomers] = useState<Customer[]>([])
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [submitLoading, setSubmitLoading] = useState(false)

  // Form state
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    dob: '',
    sex: 'MALE' as 'MALE' | 'FEMALE' | 'OTHER',
    phone: '',
    email: '',
    address: '',
    emergencyName: '',
    emergencyPhone: '',
  })

  useEffect(() => {
    async function loadCustomers() {
      const { data, error } = await supabase
        .from('customer_profiles')
        .select('id, full_name, email, phone')
        .is('patient_id', null)
        .order('full_name', { ascending: true })

      if (!error && data) {
        setCustomers(data)
      }
      setLoading(false)
    }
    loadCustomers()
  }, [supabase])

  function handleCustomerSelect(customerId: string) {
    setSelectedCustomerId(customerId)
    if (!customerId) {
      setForm({
        firstName: '',
        lastName: '',
        dob: '',
        sex: 'MALE',
        phone: '',
        email: '',
        address: '',
        emergencyName: '',
        emergencyPhone: '',
      })
      return
    }

    const customer = customers.find((c) => c.id === customerId)
    if (customer) {
      // Split full name into first and last names
      const parts = customer.full_name.trim().split(/\s+/)
      const firstName = parts.slice(0, -1).join(' ') || parts[0] || ''
      const lastName = parts.length > 1 ? parts[parts.length - 1] : ''

      setForm((prev) => ({
        ...prev,
        firstName,
        lastName,
        phone: customer.phone,
        email: customer.email,
      }))
      toast.success(`Prefilled from ${customer.full_name}'s registration!`)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.firstName.trim() || !form.lastName.trim() || !form.dob || !form.phone.trim()) {
      toast.error('Please fill in all required fields.')
      return
    }

    setSubmitLoading(true)

    try {
      // 1. Insert patient
      const { data: patient, error: patientError } = await supabase
        .from('patients')
        .insert({
          first_name: form.firstName.trim(),
          last_name: form.lastName.trim(),
          date_of_birth: form.dob,
          sex: form.sex,
          phone: form.phone.trim(),
          email: form.email.trim().toLowerCase() || null,
          address: form.address.trim() || null,
          emergency_contact_name: form.emergencyName.trim() || null,
          emergency_contact_phone: form.emergencyPhone.trim() || null,
          customer_profile_id: selectedCustomerId || null,
        })
        .select()
        .single()

      if (patientError) throw patientError

      // 2. Link customer profile if selected
      if (selectedCustomerId) {
        const { error: linkError } = await supabase
          .from('customer_profiles')
          .update({ patient_id: patient.id })
          .eq('id', selectedCustomerId)

        if (linkError) throw linkError
      }

      // 3. Initialize medical history
      const { error: historyError } = await supabase
        .from('medical_history')
        .insert({
          patient_id: patient.id,
          allergies: [],
          current_medications: [],
          chronic_conditions: [],
          notes: '',
        })

      if (historyError) {
        console.error('Failed to create initial medical history:', historyError)
      }

      toast.success('Patient added and linked successfully!')
      router.push(`/clinic/patients/${patient.id}`)
      router.refresh()
    } catch (err: unknown) {
      console.error('Create patient error:', err)
      const message = err instanceof Error ? err.message : 'Failed to create patient.'
      toast.error(message)
      setSubmitLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="spinner animate-spin" size={32} />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-fade-in">
      {/* Top bar */}
      <div className="flex items-center gap-4">
        <Link href="/clinic/patients" className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-all">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold">Add New Patient</h1>
          <p className="text-slate-400 mt-1">Register a new patient or link an existing customer registration.</p>
        </div>
      </div>

      <div className="glass-card p-6 md:p-8 space-y-8">
        {/* Link Customer Account */}
        <div className="p-4 rounded-xl border border-blue-500/20 bg-blue-600/5 space-y-4">
          <div className="flex items-start gap-3">
            <Users className="text-blue-400 shrink-0 mt-0.5" size={20} />
            <div>
              <p className="font-semibold text-sm text-blue-300">Link to Registered Customer Profile</p>
              <p className="text-xs text-slate-400 mt-0.5">
                If the patient has already registered an account using the website mobile/desktop portal, select them below to auto-fill their info.
              </p>
            </div>
          </div>

          <select
            value={selectedCustomerId}
            onChange={(e) => handleCustomerSelect(e.target.value)}
            className="input-field max-w-md w-full bg-slate-900 border-slate-800"
          >
            <option value="">-- Select Registered Customer (Optional) --</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name} ({c.email})
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Demographics */}
          <div>
            <h2 className="text-base font-semibold text-slate-300 mb-4 border-b border-slate-800 pb-2">Demographics</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="form-label">First Name *</label>
                <div className="relative">
                  <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    className="input-field pl-9"
                    placeholder="John"
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Last Name *</label>
                <div className="relative">
                  <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    className="input-field pl-9"
                    placeholder="Doe"
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Date of Birth *</label>
                <div className="relative">
                  <Calendar size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="date"
                    required
                    value={form.dob}
                    onChange={(e) => setForm({ ...form, dob: e.target.value })}
                    className="input-field pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Sex *</label>
                <select
                  value={form.sex}
                  onChange={(e) => setForm({ ...form, sex: e.target.value as 'MALE' | 'FEMALE' | 'OTHER' })}
                  className="input-field"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 2: Contact Info */}
          <div>
            <h2 className="text-base font-semibold text-slate-300 mb-4 border-b border-slate-800 pb-2">Contact Info</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="form-label">Phone Number *</label>
                <div className="relative">
                  <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input-field pl-9"
                    placeholder="09171234567"
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Email Address</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="input-field pl-9"
                    placeholder="john.doe@example.com"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="form-label">Address</label>
                <div className="relative">
                  <MapPin size={15} className="absolute left-3 top-3 text-slate-500" />
                  <textarea
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="input-field pl-9 min-h-[80px]"
                    placeholder="123 Main St, Quezon City"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Emergency Contact */}
          <div>
            <h2 className="text-base font-semibold text-slate-300 mb-4 border-b border-slate-800 pb-2">Emergency Contact</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="form-label">Contact Person Name</label>
                <div className="relative">
                  <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={form.emergencyName}
                    onChange={(e) => setForm({ ...form, emergencyName: e.target.value })}
                    className="input-field pl-9"
                    placeholder="Jane Doe"
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Contact Person Phone</label>
                <div className="relative">
                  <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="tel"
                    value={form.emergencyPhone}
                    onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
                    className="input-field pl-9"
                    placeholder="09187654321"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-6">
            <Link href="/clinic/patients" className="btn-secondary px-6 py-2.5">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitLoading}
              className="btn-primary px-8 py-2.5 flex items-center gap-2"
            >
              {submitLoading && <Loader2 className="animate-spin" size={16} />}
              Save Patient Record
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
