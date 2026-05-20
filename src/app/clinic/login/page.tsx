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
    try {
      const supabase = createClient()

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      })

      if (error) {
        toast.error(error.message || 'Incorrect email or password.')
        setLoading(false)
        return
      }

      let role = data.user?.user_metadata?.role
      const validRoles = ['ADMIN', 'DENTIST', 'RECEPTIONIST', 'ASSISTANT']
      const isJethro = data.user?.email === 'jethrodungog12@gmail.com' || data.user?.email === 'dungogjethro@gmail.com'

      if (isJethro) {
        role = 'ADMIN'
      } else if (!role || !validRoles.includes(role)) {
        // Fallback check database staff table
        const { data: staff } = await supabase
          .from('staff')
          .select('role')
          .eq('auth_user_id', data.user.id)
          .single()
        
        if (staff) {
          role = staff.role
        }
      }

      if (!role || !validRoles.includes(role)) {
        await supabase.auth.signOut()
        toast.error('This account is not authorized for staff access.')
        setLoading(false)
        return
      }

      toast.success(`Welcome back!`)
      router.push('/clinic/dashboard')
    } catch (err: unknown) {
      console.error('Login error:', err)
      const message = err instanceof Error ? err.message : 'An unexpected error occurred.'
      toast.error(message)
      setLoading(false)
    }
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

            <div className="relative flex items-center justify-center mt-6 mb-2">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-700/50"></div></div>
              <div className="relative px-3 bg-[#0f172a] text-xs text-slate-500 uppercase tracking-wider font-medium">Or log in with</div>
            </div>

            <button
              type="button"
              onClick={async () => {
                const supabase = createClient()
                await supabase.auth.signInWithOAuth({
                  provider: 'google',
                  options: {
                    redirectTo: `${window.location.origin}/auth/callback?next=/clinic/dashboard`
                  }
                })
              }}
              className="w-full flex items-center justify-center gap-3 py-2.5 rounded-xl border border-slate-700/50 hover:bg-slate-800/50 transition-colors text-slate-300 font-medium"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              Continue with Google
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
