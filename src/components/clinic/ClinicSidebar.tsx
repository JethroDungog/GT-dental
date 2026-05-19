'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  LayoutDashboard, Calendar, Users, MessageSquare, FileText,
  Settings, ShieldCheck, LogOut, ClipboardList, ChevronDown,
} from 'lucide-react'
import { useState } from 'react'

type Staff = { name?: string; role?: string; email?: string } | null

export default function ClinicSidebar({
  staff,
  userRole,
}: {
  staff: Staff
  userRole: string
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [collapsed, setCollapsed] = useState(false)

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/clinic/login')
  }

  const isAdmin = userRole === 'ADMIN'

  const navItems = [
    { href: '/clinic/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/clinic/calendar', label: 'Calendar', icon: Calendar },
    { href: '/clinic/patients', label: 'Patients', icon: Users },
    { href: '/clinic/requests', label: 'Booking Requests', icon: ClipboardList },
    { href: '/clinic/messages', label: 'Messages', icon: MessageSquare },
    ...(isAdmin
      ? [
          { href: '/clinic/staff', label: 'Staff', icon: ShieldCheck },
          { href: '/clinic/audit', label: 'Audit Log', icon: FileText },
          { href: '/clinic/settings', label: 'Settings', icon: Settings },
        ]
      : []),
  ]

  const roleColors: Record<string, string> = {
    ADMIN: 'badge-red',
    DENTIST: 'badge-blue',
    RECEPTIONIST: 'badge-teal',
    ASSISTANT: 'badge-yellow',
  }

  return (
    <aside
      className="flex flex-col shrink-0 transition-all duration-300"
      style={{
        width: collapsed ? '72px' : '240px',
        background: 'var(--surface-1)',
        borderRight: '1px solid var(--border-subtle)',
        minHeight: '100vh',
      }}
    >
      {/* Logo */}
      <div className="flex items-center gap-2.5 p-4 pb-6" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-lg shrink-0">
          🦷
        </div>
        {!collapsed && (
          <div>
            <p className="font-bold text-sm leading-tight">GT Dental</p>
            <p className="text-xs text-slate-500">Staff Portal</p>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="ml-auto text-slate-600 hover:text-slate-400 transition-colors"
        >
          <ChevronDown size={16} className={`transition-transform ${collapsed ? '-rotate-90' : 'rotate-90'}`} />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/')
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                active
                  ? 'bg-blue-600/20 text-blue-300'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
              title={collapsed ? item.label : undefined}
            >
              <item.icon size={18} className="shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          )
        })}
      </nav>

      {/* User info */}
      <div className="p-3" style={{ borderTop: '1px solid var(--border-subtle)' }}>
        {!collapsed && staff && (
          <div className="px-3 py-2 mb-2 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)' }}>
            <p className="text-sm font-medium truncate">{staff.name}</p>
            <span className={`badge text-xs mt-1 ${roleColors[staff.role || ''] || 'badge-gray'}`}>
              {staff.role}
            </span>
          </div>
        )}
        <button
          onClick={signOut}
          className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-slate-500 hover:text-red-400 hover:bg-red-400/10 transition-all`}
          title={collapsed ? 'Sign out' : undefined}
        >
          <LogOut size={16} className="shrink-0" />
          {!collapsed && 'Sign out'}
        </button>
      </div>
    </aside>
  )
}
