'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import { Eye, EyeOff, Mail, Lock, ChevronRight, ShieldCheck } from 'lucide-react'
import Link from 'next/link'

export default function ClinicLoginPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const supabase = createClient()

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })

    if (error) {
      toast.error('Incorrect email or password.')
      setLoading(false)
      return
    }

    const role = data.user?.user_metadata?.role
    const validRoles = ['ADMIN', 'DENTIST', 'RECEPTIONIST', 'ASSISTANT']

    if (!role || !validRoles.includes(role)) {
      await supabase.auth.signOut()
      toast.error('This account is not authorized for staff access.')
      setLoading(false)
      return
    }

    toast.success(`Welcome back!`)
    router.push('/clinic/dashboard')
  }

  return (
    <div className="hero-gradient min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600 to-violet-800 mb-4 shadow-lg">
            <ShieldCheck size={26} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold">Staff Login</h1>
          <p className="text-slate-400 text-sm mt-1">GT Dental Clinic — Staff Portal</p>
        </div>

        <div className="glass-card p-8">
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label htmlFor="staff-email" className="form-label">Email Address</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  id="staff-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@gtdental.com"
                  className="input-field pl-10"
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            <div>
              <label htmlFor="staff-password" className="form-label">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  id="staff-password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  className="input-field pl-10 pr-10"
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="p-3 rounded-xl text-xs text-slate-500"
              style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
              🔒 Staff accounts are created by the clinic administrator only. Self-registration is not available for staff.
            </div>

            <button type="submit" className="btn-primary w-full py-3" disabled={loading}
              style={{ background: 'linear-gradient(135deg, rgb(124,58,237), rgb(91,33,182))' }}>
              {loading ? <span className="spinner" /> : (
                <>Sign In to Staff Portal <ChevronRight size={16} /></>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-slate-700 mt-6">
          Are you a patient?{' '}
          <Link href="/login" className="text-slate-500 hover:text-slate-400">
            Patient Login →
          </Link>
        </p>
      </div>
    </div>
  )
}
