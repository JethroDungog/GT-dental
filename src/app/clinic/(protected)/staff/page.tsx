'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import { Plus, Pencil, Power, User, Mail, ShieldAlert, Sparkles } from 'lucide-react'
import { format } from 'date-fns'

type StaffMember = {
  id: string
  auth_user_id: string | null
  name: string
  email: string
  role: 'ADMIN' | 'DENTIST' | 'RECEPTIONIST' | 'ASSISTANT'
  is_active: boolean
  created_at: string
}

export default function StaffPage() {
  const supabase = createClient()
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  
  // Modal state
  const [isOpen, setIsOpen] = useState(false)
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null)
  const [form, setForm] = useState({
    name: '',
    email: '',
    role: 'DENTIST' as StaffMember['role'],
    is_active: true
  })
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true

    async function checkRoleAndLoad() {
      // Get current logged-in user
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Verify that they are an ADMIN
      const { data: currentStaff } = await supabase
        .from('staff')
        .select('role')
        .eq('auth_user_id', user.id)
        .single()

      const isUserAdmin = currentStaff?.role === 'ADMIN' || 
                          user.email === 'jethrodungog12@gmail.com' || 
                          user.email === 'dungogjethro@gmail.com'

      if (!active) return
      setIsAdmin(isUserAdmin)

      if (!isUserAdmin) {
        setLoading(false)
        return
      }

      // Fetch staff members
      const { data, error } = await supabase
        .from('staff')
        .select('*')
        .order('created_at', { ascending: false })

      if (!active) return
      if (!error && data) {
        setStaff(data as StaffMember[])
      }
      setLoading(false)
    }

    checkRoleAndLoad()

    return () => {
      active = false
    }
  }, [supabase])

  function handleOpenAdd() {
    setEditingStaff(null)
    setForm({
      name: '',
      email: '',
      role: 'DENTIST',
      is_active: true
    })
    setIsOpen(true)
  }

  function handleOpenEdit(member: StaffMember) {
    setEditingStaff(member)
    setForm({
      name: member.name,
      email: member.email,
      role: member.role,
      is_active: member.is_active
    })
    setIsOpen(true)
  }

  async function handleToggleStatus(member: StaffMember) {
    const newStatus = !member.is_active
    const { error } = await supabase
      .from('staff')
      .update({ is_active: newStatus, updated_at: new Date().toISOString() })
      .eq('id', member.id)

    if (error) {
      toast.error('Failed to update staff status.')
      return
    }

    toast.success(`${member.name} is now ${newStatus ? 'Active' : 'Inactive'}.`)
    setStaff(prev => prev.map(s => s.id === member.id ? { ...s, is_active: newStatus } : s))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim() || !form.email.trim()) {
      toast.error('Name and Email are required.')
      return
    }

    setSubmitting(true)
    try {
      if (editingStaff) {
        // Edit staff member
        const { data, error } = await supabase
          .from('staff')
          .update({
            name: form.name.trim(),
            role: form.role,
            is_active: form.is_active,
            updated_at: new Date().toISOString()
          })
          .eq('id', editingStaff.id)
          .select()
          .single()

        if (error) throw error
        toast.success('Staff member updated successfully!')
        setStaff(prev => prev.map(s => s.id === editingStaff.id ? (data as StaffMember) : s))
        setIsOpen(false)
      } else {
        // Add new staff member
        const { data, error } = await supabase
          .from('staff')
          .insert({
            name: form.name.trim(),
            email: form.email.trim().toLowerCase(),
            role: form.role,
            is_active: form.is_active
          })
          .select()
          .single()

        if (error) {
          if (error.code === '23505') {
            toast.error('A staff member with this email already exists.')
            return
          }
          throw error
        }

        toast.success('Staff member added successfully!')
        setStaff(prev => [data as StaffMember, ...prev])
        setIsOpen(false)
      }
    } catch (err: unknown) {
      console.error(err)
      const msg = err instanceof Error ? err.message : 'Something went wrong.'
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="spinner" />
      </div>
    )
  }

  if (isAdmin === false) {
    return (
      <div className="glass-card p-12 text-center max-w-lg mx-auto mt-12 space-y-4">
        <ShieldAlert size={48} className="mx-auto text-red-500 animate-pulse" />
        <h2 className="text-xl font-bold">Access Denied</h2>
        <p className="text-slate-400 text-sm">
          You do not have administrative permissions to view or manage the staff directory.
        </p>
      </div>
    )
  }

  const roleColors: Record<string, string> = {
    ADMIN: 'badge-red',
    DENTIST: 'badge-blue',
    RECEPTIONIST: 'badge-teal',
    ASSISTANT: 'badge-yellow',
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            Staff Directory <Sparkles size={18} className="text-blue-400" />
          </h1>
          <p className="text-slate-400 mt-1">Manage credentials, clinic roles, and portal access permissions.</p>
        </div>
        <button onClick={handleOpenAdd} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Add Staff
        </button>
      </div>

      {/* Staff List */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email Address</th>
                <th>Clinic Role</th>
                <th>Status</th>
                <th>Created At</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {staff.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-500">
                    No staff members registered yet.
                  </td>
                </tr>
              ) : (
                staff.map((member) => (
                  <tr key={member.id} className={!member.is_active ? 'opacity-60' : ''}>
                    <td className="font-semibold text-slate-200">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs text-slate-400 border border-slate-700">
                          {member.name.charAt(0)}
                        </div>
                        {member.name}
                      </div>
                    </td>
                    <td className="text-slate-400 font-mono text-sm">{member.email}</td>
                    <td>
                      <span className={`badge ${roleColors[member.role]}`}>
                        {member.role}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${member.is_active ? 'badge-green' : 'badge-gray'}`}>
                        {member.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="text-slate-500 text-sm">
                      {format(new Date(member.created_at), 'MMM d, yyyy')}
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleOpenEdit(member)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-white/5 transition-all"
                          title="Edit Details"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(member)}
                          className={`p-1.5 rounded-lg transition-all ${
                            member.is_active 
                              ? 'text-emerald-500 hover:bg-emerald-500/10' 
                              : 'text-red-400 hover:bg-red-400/10'
                          }`}
                          title={member.is_active ? 'Deactivate Staff' : 'Activate Staff'}
                        >
                          <Power size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4">
          <div className="glass-card max-w-md w-full p-6 space-y-6 relative border border-white/10 shadow-2xl">
            <div>
              <h2 className="text-lg font-bold text-slate-200 flex items-center gap-2">
                {editingStaff ? 'Edit Staff Details' : 'Add Staff Member'}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {editingStaff 
                  ? 'Update role, name and configuration for this staff profile.' 
                  : 'Enter staff details to enable portal authentication.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="form-label">Full Name</label>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Dr. Jane Smith"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="form-label">Email Address</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="email"
                    required
                    disabled={!!editingStaff}
                    value={form.email}
                    onChange={(e) => setForm(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="janesmith@gmail.com"
                    className="input-field pl-10 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
                {!editingStaff && (
                  <p className="text-[10px] text-slate-500">
                    The staff member must sign up or log in using this matching email.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="form-label">Clinic Role</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm(prev => ({ ...prev, role: e.target.value as StaffMember['role'] }))}
                  className="input-field"
                >
                  <option value="DENTIST">Dentist (Clinical)</option>
                  <option value="ASSISTANT">Dental Assistant</option>
                  <option value="RECEPTIONIST">Receptionist (Front Desk)</option>
                  <option value="ADMIN">System Administrator</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl border border-white/5" style={{ background: 'rgba(255,255,255,0.02)' }}>
                <div>
                  <p className="text-sm font-medium">Active Status</p>
                  <p className="text-xs text-slate-500">Enable or disable access to the clinic dashboard.</p>
                </div>
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm(prev => ({ ...prev, is_active: e.target.checked }))}
                  className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-blue-600 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-3 pt-4 justify-end">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-slate-200 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary px-5 py-2 text-sm"
                >
                  {submitting ? 'Saving...' : editingStaff ? 'Save Changes' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
