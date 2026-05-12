import React, { useState } from 'react';
import { Settings, Save, Clock, Building } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useUIStore } from '../store/uiStore';
import { settingsApi } from '../api/client';

const TIMEZONES = [
  'Asia/Manila',
  'Asia/Singapore',
  'Asia/Tokyo',
  'UTC',
  'America/New_York',
  'Europe/London',
];

const SLOT_DURATIONS = [15, 20, 30, 45, 60, 90];

export function SettingsPage() {
  const addToast = useUIStore((s) => s.addToast);

  const [clinicName, setClinicName] = useState(
    import.meta.env.VITE_CLINIC_NAME ?? 'Dental Clinic'
  );
  const [timezone, setTimezone] = useState('Asia/Manila');
  const [slotDuration, setSlotDuration] = useState(30);
  const [isSaving, setIsSaving] = useState(false);

  const queryClient = useQueryClient();

  const { data: currentSettings, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get(),
  });

  React.useEffect(() => {
    if (currentSettings) {
      setClinicName(currentSettings.clinicName);
      setTimezone(currentSettings.timezone);
      setSlotDuration(currentSettings.slotDuration);
    }
  }, [currentSettings]);

  const mutation = useMutation({
    mutationFn: (data: any) => settingsApi.update(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      addToast({ type: 'success', title: 'Settings saved', message: 'Changes applied globally.' });
    },
    onError: (err: Error) => addToast({ type: 'error', title: 'Failed to save', message: err.message }),
  });

  const handleSave = () => {
    mutation.mutate({ clinicName, timezone, slotDuration });
  };

  if (isLoading) return <div className="p-8 text-center animate-pulse">Loading settings...</div>;

  return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Settings className="w-6 h-6 text-brand-400" />
            Clinic Settings
          </h1>
          <p className="page-subtitle">Configure clinic-wide defaults (ADMIN only)</p>
        </div>
      </div>

      <div className="space-y-6">
        <div className="card">
          <h2 className="text-sm font-semibold text-slate-300 mb-5 flex items-center gap-2">
            <Building className="w-4 h-4 text-brand-400" />
            Clinic Information
          </h2>
          <div className="form-group">
            <label htmlFor="clinic-name" className="label">Clinic Name</label>
            <input
              id="clinic-name"
              type="text"
              className="input"
              value={clinicName}
              onChange={(e) => setClinicName(e.target.value)}
            />
          </div>
        </div>

        <div className="card">
          <h2 className="text-sm font-semibold text-slate-300 mb-5 flex items-center gap-2">
            <Clock className="w-4 h-4 text-brand-400" />
            Scheduling Defaults
          </h2>
          <div className="space-y-4">
            <div className="form-group">
              <label htmlFor="timezone" className="label">Timezone</label>
              <select
                id="timezone"
                className="select"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
              <p className="text-xs text-slate-500 mt-1">
                Current time: {new Date().toLocaleTimeString('en-PH', { timeZone: timezone })} ({timezone})
              </p>
            </div>

            <div className="form-group">
              <label htmlFor="slot-duration" className="label">Default Appointment Slot (minutes)</label>
              <div className="flex flex-wrap gap-2 mt-1">
                {SLOT_DURATIONS.map((d) => (
                  <button
                    key={d}
                    id={`slot-${d}`}
                    onClick={() => setSlotDuration(d)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium border transition-all duration-150 ${
                      slotDuration === d
                        ? 'bg-brand-600 border-brand-500 text-white shadow-glow'
                        : 'border-surface-border text-slate-400 hover:border-slate-500 hover:text-slate-200'
                    }`}
                  >
                    {d} min
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="text-sm font-semibold text-slate-300 mb-4">Security</h2>
          <div className="space-y-3 text-sm">
            {[
              ['Auth', 'JWT RS256 (Access: 15 min / Refresh: 7 days)'],
              ['Password Hashing', 'bcrypt cost factor 12'],
              ['Session Timeout', '5 minutes inactivity'],
              ['HTTPS', 'Enforced via Nginx reverse proxy'],
              ['Cookies', 'httpOnly, Secure, SameSite=Strict'],
              ['RBAC', 'Casbin policy-based enforcement at API layer'],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between py-2 border-b border-surface-border/30 last:border-0">
                <span className="text-slate-500">{label}</span>
                <span className="text-slate-300 text-right font-mono text-xs">{value}</span>
              </div>
            ))}
          </div>
        </div>

        <button
          id="btn-save-settings"
          onClick={handleSave}
          disabled={mutation.isPending}
          className="btn-primary btn-lg w-full"
        >
          {mutation.isPending ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Saving...
            </span>
          ) : (
            <>
              <Save className="w-4 h-4" />
              Save Settings
            </>
          )}
        </button>
      </div>
    </div>
  );
}
