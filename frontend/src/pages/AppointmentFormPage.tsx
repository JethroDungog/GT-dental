import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Calendar, Clock, User, UserRound, MapPin, FileText, Save, Search } from 'lucide-react';
import { format, addMinutes, parseISO, startOfToday } from 'date-fns';
import { appointmentsApi, patientsApi, staffApi } from '../api/client';
import { useUIStore } from '../store/uiStore';
import { z } from 'zod';

const appointmentFormSchema = z.object({
  patientId: z.string().min(1, 'Please select a patient'),
  dentistId: z.string().min(1, 'Please select an attending dentist'),
  scheduledAt: z.string().refine((d) => !isNaN(Date.parse(d)), 'Invalid scheduled date/time'),
  durationMinutes: z.number().min(15, 'Duration must be at least 15 minutes').max(240, 'Duration cannot exceed 4 hours'),
  appointmentType: z.enum(['CONSULTATION', 'CLEANING', 'EXTRACTION', 'FILLING', 'XRAY', 'FOLLOWUP', 'ROOT_CANAL', 'CROWN_BRIDGE', 'OTHER']),
  room: z.string().optional(),
  notes: z.string().optional()
});

export function AppointmentFormPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const location = useLocation();
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  // Pre-fill from state or query params
  const initialPatientId = (location.state as any)?.patientId || params.get('patientId') || '';
  const initialDate = params.get('date') || format(new Date(), 'yyyy-MM-dd');
  const initialTime = params.get('time') || '09:00';

  const [form, setForm] = useState({
    patientId: initialPatientId,
    dentistId: '',
    assistantId: '',
    scheduledAt: `${initialDate}T${initialTime}:00`,
    durationMinutes: 30,
    appointmentType: 'CONSULTATION',
    notes: '',
    room: '1',
  });

  const [patientSearch, setPatientSearch] = useState('');
  const [showPatientResults, setShowPatientResults] = useState(false);

  const { data: patients } = useQuery({
    queryKey: ['patients', patientSearch],
    queryFn: () => patientsApi.list({ search: patientSearch, limit: 5 }),
    enabled: patientSearch.length >= 1,
  });

  const { data: dentists } = useQuery({
    queryKey: ['staff', 'dentists'],
    queryFn: () => staffApi.list({ role: 'DENTIST', isActive: true }),
  });

  const { data: assistants } = useQuery({
    queryKey: ['staff', 'assistants'],
    queryFn: () => staffApi.list({ role: 'ASSISTANT', isActive: true }),
  });

  const mutation = useMutation({
    mutationFn: (data: any) => appointmentsApi.create(data),
    onSuccess: () => {
      addToast({ type: 'success', title: 'Appointment booked successfully' });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      navigate('/calendar');
    },
    onError: (err: Error) => addToast({ type: 'error', title: err.message }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const result = appointmentFormSchema.safeParse(form);
    
    if (!result.success) {
      const firstError = result.error.errors[0];
      addToast({ type: 'error', title: 'Validation Error', message: firstError.message });
      return;
    }
    
    mutation.mutate({
      ...form,
      scheduledAt: new Date(form.scheduledAt).toISOString(),
    });
  };

  // Fetch selected patient directly if they were pre-selected (not from search results)
  const { data: selectedPatientDirect } = useQuery({
    queryKey: ['patient', form.patientId],
    queryFn: () => patientsApi.get(form.patientId),
    enabled: !!form.patientId,
  });

  const selectedPatient = patients?.data?.find((p: any) => p.id === form.patientId) ?? selectedPatientDirect;

  return (
    <div className="max-w-3xl mx-auto animate-fade-in">
      <button onClick={() => navigate(-1)} className="btn-ghost btn-sm mb-6">
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="page-header mb-8">
        <div>
          <h1 className="page-title">Book Appointment</h1>
          <p className="page-subtitle">Schedule a new visit for a patient</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 pb-20">
        {/* Patient Selection */}
        <section className="card space-y-4">
          <div className="flex items-center gap-2 text-brand-400 mb-2">
            <User className="w-5 h-5" />
            <h2 className="font-bold">Patient Selection</h2>
          </div>

          {!form.patientId ? (
            <div className="relative">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  className="input pl-10"
                  placeholder="Search patient by name or phone..."
                  value={patientSearch}
                  onChange={e => { setPatientSearch(e.target.value); setShowPatientResults(true); }}
                />
              </div>
              
              {showPatientResults && patients?.data && patientSearch.length >= 1 && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-surface-card border border-surface-border rounded-xl shadow-xl z-20 overflow-hidden">
                  {patients.data.map((p: any) => (
                    <button
                      key={p.id}
                      type="button"
                      className="w-full text-left px-4 py-3 hover:bg-surface-hover flex items-center gap-3 border-b border-surface-border last:border-0"
                      onClick={() => {
                        setForm({...form, patientId: p.id});
                        setShowPatientResults(false);
                      }}
                    >
                      <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-white">
                        {p.firstName[0]}{p.lastName[0]}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{p.firstName} {p.lastName}</p>
                        <p className="text-xs font-semibold text-slate-600">{p.phone}</p>
                      </div>
                    </button>
                  ))}
                  {patients.data.length === 0 && (
                    <div className="p-4 text-center text-sm text-slate-500">
                      No patients found. <button type="button" onClick={() => navigate('/patients/new')} className="text-brand-400 hover:underline">Register new?</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between p-4 bg-brand-50 border border-brand-200 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-brand-500 flex items-center justify-center text-white font-extrabold text-sm">
                  {selectedPatient?.firstName?.[0]?.toUpperCase() || '?'}
                </div>
                <div>
                  <p className="font-extrabold text-slate-900 text-base">{selectedPatient?.firstName} {selectedPatient?.lastName}</p>
                  <p className="text-xs font-semibold text-slate-600">{selectedPatient?.phone}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setForm({...form, patientId: ''})}
                className="text-xs font-bold text-slate-500 hover:text-slate-900 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                Change
              </button>
            </div>
          )}
        </section>

        {/* Schedule Details */}
        <section className="card grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2 flex items-center gap-2 text-brand-400 mb-2">
            <Calendar className="w-5 h-5" />
            <h2 className="font-bold">Schedule & Staff</h2>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-bold text-slate-700">Date & Start Time *</label>
            <input
              type="datetime-local"
              className="input"
              value={form.scheduledAt}
              onChange={e => setForm({...form, scheduledAt: e.target.value})}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-bold text-slate-700">Duration (Minutes)</label>
            <select
              className="input"
              value={form.durationMinutes}
              onChange={e => setForm({...form, durationMinutes: parseInt(e.target.value)})}
            >
              <option value={15}>15 mins</option>
              <option value={30}>30 mins</option>
              <option value={45}>45 mins</option>
              <option value={60}>60 mins</option>
              <option value={90}>90 mins</option>
              <option value={120}>120 mins</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-bold text-slate-700">Dentist *</label>
            <select
              className="input"
              value={form.dentistId}
              onChange={e => setForm({...form, dentistId: e.target.value})}
              required
            >
              <option value="">Select Dentist</option>
              {dentists?.map((d: any) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-bold text-slate-700">Assistant (Optional)</label>
            <select
              className="input"
              value={form.assistantId}
              onChange={e => setForm({...form, assistantId: e.target.value})}
            >
              <option value="">No Assistant</option>
              {assistants?.map((a: any) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-bold text-slate-700">Procedure Type</label>
            <select
              className="input"
              value={form.appointmentType}
              onChange={e => setForm({...form, appointmentType: e.target.value})}
            >
              <option value="CONSULTATION">Consultation</option>
              <option value="CLEANING">Cleaning / Prophylaxis</option>
              <option value="FILLING">Filling / Restoration</option>
              <option value="EXTRACTION">Extraction</option>
              <option value="ROOT_CANAL">Root Canal</option>
              <option value="CROWN_BRIDGE">Crown & Bridge</option>
              <option value="XRAY">X-Ray / Imaging</option>
              <option value="FOLLOWUP">Follow-up</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-bold text-slate-700">Room</label>
            <input
              type="text"
              className="input"
              value={form.room}
              onChange={e => setForm({...form, room: e.target.value})}
              placeholder="Room 1"
            />
          </div>

          <div className="md:col-span-2 space-y-1.5">
            <label className="text-sm font-bold text-slate-700">Appointment Notes</label>
            <textarea
              className="input min-h-[100px] py-2"
              value={form.notes}
              onChange={e => setForm({...form, notes: e.target.value})}
              placeholder="Reason for visit or special instructions..."
            />
          </div>
        </section>

        <div className="flex justify-end gap-3 pt-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="btn-ghost"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="btn-primary"
          >
            <Save className="w-4 h-4" />
            {mutation.isPending ? 'Booking...' : 'Confirm Appointment'}
          </button>
        </div>
      </form>
    </div>
  );
}
