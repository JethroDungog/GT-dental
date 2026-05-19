'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import { Eye, EyeOff, Mail, Phone, User, Lock, ChevronRight, AlertCircle } from 'lucide-react'

export default function RegisterPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  function validate() {
    const e: Record<string, string> = {}
    if (!form.fullName.trim()) e.fullName = 'Full name is required'
    if (!/^[\w.+\-]+@[a-zA-Z\d\-]+\.[a-zA-Z]{2,}$/.test(form.email))
      e.email = 'Enter a valid email address'
    if (!/^[0-9+\-\s]{7,15}$/.test(form.phone.trim()))
      e.phone = 'Enter a valid phone number'
    if (form.password.length < 8)
      e.password = 'Password must be at least 8 characters'
    if (form.password !== form.confirmPassword)
      e.confirmPassword = 'Passwords do not match'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)

    try {
      const supabase = createClient()

      // 1. Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: form.email.trim().toLowerCase(),
        password: form.password,
        options: {
          data: { role: 'CUSTOMER', full_name: form.fullName.trim() },
        },
      })

      if (authError) {
        if (authError.message.includes('already registered')) {
          setErrors({ email: 'An account with this email already exists.' })
          return
        }
        throw authError
      }

      if (!authData.user) throw new Error('Registration failed. Please try again.')

      // 2. Insert customer profile (phone uniqueness enforced by DB)
      const { error: profileError } = await supabase
        .from('customer_profiles')
        .insert({
          id: authData.user.id,
          full_name: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
        })

      if (profileError) {
        // Phone already in use
        if (profileError.code === '23505') {
          if (profileError.message.includes('phone')) {
            setErrors({ phone: 'An account with this phone number already exists.' })
          } else {
            setErrors({ email: 'An account with this email already exists.' })
          }
          // Clean up the auth user that was created
          await supabase.auth.signOut()
          return
        }
        throw profileError
      }

      toast.success('Account created! Please check your email to verify.')
      router.push('/login?registered=1')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  async function handleGoogleSignUp() {
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/register/complete`,
        queryParams: { access_type: 'offline', prompt: 'consent' },
      },
    })
    if (error) toast.error(error.message)
  }

  const field = (
    key: keyof typeof form,
    label: string,
    type: string,
    placeholder: string,
    Icon: React.ComponentType<{ size?: number; className?: string }>
  ) => (
    <div>
      <label htmlFor={key} className="form-label">{label}</label>
      <div className="relative">
        <Icon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          id={key}
          type={type === 'password' ? (showPass ? 'text' : 'password') : type}
          value={form[key]}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          placeholder={placeholder}
          className="input-field pl-10 pr-10"
          autoComplete={key === 'password' ? 'new-password' : undefined}
        />
        {(type === 'password') && (
          <button
            type="button"
            onClick={() => setShowPass(!showPass)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
          >
            {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
      {errors[key] && (
        <p className="mt-1.5 text-xs text-red-400 flex items-center gap-1">
          <AlertCircle size={12} /> {errors[key]}
        </p>
      )}
    </div>
  )

  return (
    <div className="hero-gradient min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 mb-4 shadow-lg text-2xl">
            🦷
          </div>
          <h1 className="text-2xl font-bold">Create your account</h1>
          <p className="text-slate-400 text-sm mt-1">Book appointments & message GT Dental online</p>
        </div>

        <div className="glass-card p-8">
          {/* Google Sign Up */}
          <button
            type="button"
            onClick={handleGoogleSignUp}
            className="w-full btn-secondary mb-6 py-3"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continue with Google
          </button>

          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 h-px" style={{ background: 'var(--border-subtle)' }} />
            <span className="text-xs text-slate-600">or sign up with email</span>
            <div className="flex-1 h-px" style={{ background: 'var(--border-subtle)' }} />
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            {field('fullName', 'Full Name', 'text', 'Juan dela Cruz', User)}
            {field('email', 'Email Address', 'email', 'juan@gmail.com', Mail)}
            {field('phone', 'Phone Number', 'tel', '+63 917 123 4567', Phone)}
            {field('password', 'Password', 'password', 'Min. 8 characters', Lock)}

            <div>
              <label htmlFor="confirmPassword" className="form-label">Confirm Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  id="confirmPassword"
                  type="password"
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  placeholder="Re-enter your password"
                  className="input-field pl-10"
                  autoComplete="new-password"
                />
              </div>
              {errors.confirmPassword && (
                <p className="mt-1.5 text-xs text-red-400 flex items-center gap-1">
                  <AlertCircle size={12} /> {errors.confirmPassword}
                </p>
              )}
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              One account per email and phone number. By registering you agree to our{' '}
              <span className="text-blue-400">Terms of Service</span> and{' '}
              <span className="text-blue-400">Privacy Policy</span>.
            </p>

            <button type="submit" className="btn-primary w-full py-3" disabled={loading}>
              {loading ? <span className="spinner" /> : (
                <>Create Account <ChevronRight size={16} /></>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-slate-500 mt-6">
          Already have an account?{' '}
          <Link href="/login" className="text-blue-400 hover:text-blue-300 font-medium">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  )
}
