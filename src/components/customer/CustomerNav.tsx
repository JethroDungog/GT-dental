'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Calendar, MessageCircle, FileText, LogOut, User as UserIcon } from 'lucide-react'
import type { User } from '@supabase/supabase-js'

type CustomerProfile = {
  full_name?: string
  phone?: string
  email?: string
  patient_id?: string | null
} | null

export default function CustomerNav({
  user,
  profile,
}: {
  user: User
  profile: CustomerProfile
}) {
  const pathname = usePathname()
  const router = useRouter()

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/')
  }

  const links = [
    { href: '/dashboard', label: 'Dashboard', icon: UserIcon },
    { href: '/book', label: 'Book', icon: Calendar },
    { href: '/messages', label: 'Messages', icon: MessageCircle },
    { href: '/profile', label: 'My Records', icon: FileText },
  ]

  const displayName = profile?.full_name || user.email?.split('@')[0] || 'Patient'

  return (
    <header
      className="sticky top-0 z-50 px-4 py-3"
      style={{
        background: 'rgba(15,23,42,0.85)',
        backdropFilter: 'blur(16px)',
        borderBottom: '1px solid var(--border-subtle)',
      }}
    >
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
        {/* Logo */}
        <Link href="/dashboard" className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-base">
            🦷
          </div>
          <span className="font-bold text-sm hidden sm:block">GT Dental</span>
        </Link>

        {/* Nav links */}
        <nav className="flex items-center gap-1">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                pathname === l.href
                  ? 'bg-blue-600/20 text-blue-300'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              <l.icon size={16} />
              <span className="hidden sm:inline">{l.label}</span>
            </Link>
          ))}
        </nav>

        {/* User + logout */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:block text-right">
            <p className="text-xs font-medium text-slate-200 leading-tight">{displayName}</p>
            <p className="text-xs text-slate-600">{user.email}</p>
          </div>
          <button
            onClick={signOut}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-slate-500 hover:text-red-400 hover:bg-red-400/10 transition-all"
            title="Sign out"
          >
            <LogOut size={15} />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  )
}
