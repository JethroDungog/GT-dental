'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import { Phone, User as UserIcon, Mail, ChevronRight, AlertCircle } from 'lucide-react'
import type { User } from '@supabase/supabase-js'

export default function RegisterCompletePage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [submitLoading, setSubmitLoading] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    const supabase = createClient()
    let isMounted = true

    async function checkAuthAndProfile() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        if (isMounted) router.push('/login')
        return
      }

      // Check if profile already exists
      const { data: profile } = await supabase
        .from('customer_profiles')
        .select('id')
        .eq('id', user.id)
        .single()

      if (profile) {
        if (isMounted) router.push('/dashboard')
        return
      }

      if (isMounted) {
        setUser(user)
        setForm({
          fullName: user.user_metadata?.full_name || '',
          email: user.email || '',
          phone: '',
        })
        setLoading(false)
      }
    }

    checkAuthAndProfile()

    return () => {
      isMounted = false
    }
  }, [router])

  function validate() {
    const e: Record<string, string> = {}
    if (!form.fullName.trim()) e.fullName = 'Full name is required'
    if (!/^[0-9+\-\s]{7,15}$/.test(form.phone.trim()))
      e.phone = 'Enter a valid phone number'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate() || !user) return
    setSubmitLoading(true)

    const supabase = createClient()
    const { error: profileError } = await supabase
      .from('customer_profiles')
      .insert({
        id: user.id,
        full_name: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
      })

    if (profileError) {
      if (profileError.code === '23505') {
        setErrors({ phone: 'An account with this phone number already exists.' })
      } else {
        toast.error(profileError.message || 'Something went wrong. Please try again.')
      }
      setSubmitLoading(false)
      return
    }

    toast.success('Profile completed successfully!')
    router.push('/dashboard')
    router.refresh()
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <span className="spinner" />
      </div>
    )
  }

  return (
    <div className="hero-gradient min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 mb-4 shadow-lg text-2xl">
            🦷
          </div>
          <h1 className="text-2xl font-bold">Complete Your Profile</h1>
          <p className="text-slate-400 text-sm mt-1">Please provide your contact details to finish setting up your account</p>
        </div>

        <div className="glass-card p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Full Name */}
            <div>
              <label htmlFor="fullName" className="form-label">Full Name</label>
              <div className="relative">
                <UserIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  id="fullName"
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="Juan dela Cruz"
                  className="input-field pl-10"
                />
              </div>
              {errors.fullName && (
                <p className="mt-1.5 text-xs text-red-400 flex items-center gap-1">
                  <AlertCircle size={12} /> {errors.fullName}
                </p>
              )}
            </div>

            {/* Email (Read Only) */}
            <div>
              <label htmlFor="email" className="form-label">Email Address</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  id="email"
                  type="email"
                  value={form.email}
                  disabled
                  className="input-field pl-10 opacity-60 cursor-not-allowed"
                />
              </div>
            </div>

            {/* Phone Number */}
            <div>
              <label htmlFor="phone" className="form-label">Phone Number</label>
              <div className="relative">
                <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  id="phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+63 917 123 4567"
                  className="input-field pl-10"
                />
              </div>
              {errors.phone && (
                <p className="mt-1.5 text-xs text-red-400 flex items-center gap-1">
                  <AlertCircle size={12} /> {errors.phone}
                </p>
              )}
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              We require a valid phone number to confirm your appointments and coordinate treatment schedules.
            </p>

            <button type="submit" className="btn-primary w-full py-3" disabled={submitLoading}>
              {submitLoading ? <span className="spinner" /> : (
                <>Complete Setup <ChevronRight size={16} /></>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
