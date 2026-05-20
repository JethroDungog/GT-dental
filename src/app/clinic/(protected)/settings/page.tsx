'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import { Settings, Save, ShieldAlert, Sparkles, MapPin, Clock, Hospital } from 'lucide-react'

type SettingsType = {
  id: string
  clinic_name: string
  timezone: string
  slot_duration: number
}

export default function SettingsPage() {
  const supabase = createClient()
  const [settings, setSettings] = useState<SettingsType>({
    id: 'global',
    clinic_name: 'GT Dental Clinic',
    timezone: 'Asia/Manila',
    slot_duration: 30
  })
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)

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

      // Fetch global settings
      const { data, error } = await supabase
        .from('system_settings')
        .select('*')
        .eq('id', 'global')
        .single()

      if (!active) return
      if (!error && data) {
        setSettings(data as SettingsType)
      }
      setLoading(false)
    }

    checkRoleAndLoad()

    return () => {
      active = false
    }
  }, [supabase])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!settings.clinic_name.trim()) {
      toast.error('Clinic Name is required.')
      return
    }

    setSaving(true)
    try {
      const { error } = await supabase
        .from('system_settings')
        .upsert({
          id: 'global',
          clinic_name: settings.clinic_name.trim(),
          timezone: settings.timezone,
          slot_duration: Number(settings.slot_duration),
          updated_at: new Date().toISOString()
        })

      if (error) throw error
      toast.success('Settings updated successfully!')
    } catch (err: unknown) {
      console.error(err)
      const msg = err instanceof Error ? err.message : 'Failed to save settings.'
      toast.error(msg)
    } finally {
      setSaving(false)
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
          You do not have administrative permissions to view or update system settings.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          Global Clinic Settings <Settings size={20} className="text-slate-400" />
        </h1>
        <p className="text-slate-400 mt-1">Configure workspace rules, timezone details, and calendar slot timing defaults.</p>
      </div>

      <form onSubmit={handleSave} className="glass-card p-6 space-y-6 border border-white/5">
        <div className="flex items-center gap-2 pb-4 border-b border-white/5">
          <Sparkles size={16} className="text-blue-400" />
          <h2 className="font-semibold text-slate-200">Clinic Profile & Scheduler Config</h2>
        </div>

        {/* Clinic Name */}
        <div className="space-y-1.5">
          <label className="form-label">Clinic Name</label>
          <div className="relative">
            <Hospital size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              required
              value={settings.clinic_name}
              onChange={(e) => setSettings(prev => ({ ...prev, clinic_name: e.target.value }))}
              placeholder="GT Dental Clinic"
              className="input-field pl-10"
            />
          </div>
        </div>

        {/* Timezone */}
        <div className="space-y-1.5">
          <label className="form-label">System Timezone</label>
          <div className="relative">
            <MapPin size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <select
              value={settings.timezone}
              onChange={(e) => setSettings(prev => ({ ...prev, timezone: e.target.value }))}
              className="input-field pl-10"
            >
              <option value="Asia/Manila">Asia/Manila (PHT)</option>
              <option value="UTC">Coordinated Universal Time (UTC)</option>
              <option value="America/New_York">Eastern Time (EST/EDT)</option>
              <option value="Europe/London">Greenwich Mean Time (BST/GMT)</option>
            </select>
          </div>
          <p className="text-[10px] text-slate-500">
            Timestamps in scheduling calculations and audit trails will respect this time zone.
          </p>
        </div>

        {/* Slot Duration */}
        <div className="space-y-1.5">
          <label className="form-label">Default Appointment Slot Duration (minutes)</label>
          <div className="relative">
            <Clock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <select
              value={settings.slot_duration}
              onChange={(e) => setSettings(prev => ({ ...prev, slot_duration: Number(e.target.value) }))}
              className="input-field pl-10"
            >
              <option value={15}>15 Minutes</option>
              <option value={30}>30 Minutes (Default)</option>
              <option value={45}>45 Minutes</option>
              <option value={60}>60 Minutes (1 Hour)</option>
            </select>
          </div>
          <p className="text-[10px] text-slate-500">
            Defines the block interval increment sizes shown in Month / Week views.
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end pt-4 border-t border-white/5">
          <button
            type="submit"
            disabled={saving}
            className="btn-primary flex items-center gap-2"
          >
            <Save size={16} />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  )
}
