import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { X, User, Calendar, Clock, MapPin, FileText, ChevronDown } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { appointmentsApi } from '../api/client';
import { useUIStore } from '../store/uiStore';
import { AppointmentCalendar } from '../components/AppointmentCalendar';
import { useAuthStore } from '../store/authStore';

const STATUS_TRANSITIONS: Record<string, string[]> = {
  SCHEDULED:   ['CONFIRMED', 'CANCELLED', 'NO_SHOW'],
  CONFIRMED:   ['IN_PROGRESS', 'CANCELLED', 'NO_SHOW'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED:   [],
  CANCELLED:   [],
  NO_SHOW:     [],
};

const STATUS_COLORS: Record<string, string> = {
  SCHEDULED:   'badge-blue',
  CONFIRMED:   'badge-green',
  IN_PROGRESS: 'badge-yellow',
  COMPLETED:   'badge-gray',
  CANCELLED:   'badge-red',
  NO_SHOW:     'badge-orange',
};

function AppointmentDetailModal({
  appointmentId,
  onClose,
}: {
  appointmentId: string;
  onClose: () => void;
}) {
  const { data: appt, isLoading } = useQuery({
    queryKey: ['appointment', appointmentId],
    queryFn: () => appointmentsApi.get(appointmentId),
  });

  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const navigate = useNavigate();

  const statusMutation = useMutation({
    mutationFn: (status: string) => appointmentsApi.update(appointmentId, { status }),
    onSuccess: () => {
      addToast({ type: 'success', title: 'Status updated' });
      queryClient.invalidateQueries({ queryKey: ['appointment', appointmentId] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
    },
    onError: (err: Error) => addToast({ type: 'error', title: err.message }),
  });

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal max-w-2xl w-full">
        {isLoading ? (
          <div className="p-12 flex justify-center">
            <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : appt ? (
          <>
            <div className="modal-header">
              <div>
                <h2 className="text-lg font-bold text-slate-900 tracking-tight">Appointment Details</h2>
                <p className="text-sm font-semibold text-slate-600 mt-0.5">
                  {format(parseISO(appt.scheduledAt), 'EEEE, MMMM d, yyyy · HH:mm')}
                </p>
              </div>
              <button onClick={onClose} className="btn-ghost p-2">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="modal-body space-y-6">
              {/* Patient */}
              <div className="flex items-center gap-3 p-4 rounded-xl bg-surface-hover/30 border border-surface-border">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-brand-600 to-purple-600 flex items-center justify-center text-lg font-bold text-white">
                  {appt.patient?.firstName?.charAt(0)}
                </div>
                <div className="flex-1">
                  <p className="text-base font-bold text-slate-900">
                    {appt.patient?.firstName} {appt.patient?.lastName}
                  </p>
                  <p className="text-sm font-semibold text-slate-600">{appt.patient?.phone}</p>
                </div>
                <button
                  onClick={() => { onClose(); navigate(`/patients/${appt.patientId}`); }}
                  className="btn-secondary btn-sm"
                  id="btn-view-patient"
                >
                  View Profile
                </button>
              </div>

              {/* Details grid */}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-slate-600 font-bold text-xs mb-1 uppercase">Dentist</p>
                  <p className="text-slate-900 font-bold">{appt.dentist?.name}</p>
                </div>
                <div>
                  <p className="text-slate-600 font-bold text-xs mb-1 uppercase">Type</p>
                  <p className="text-slate-900 font-bold">{appt.appointmentType}</p>
                </div>
                <div>
                  <p className="text-slate-600 font-bold text-xs mb-1 uppercase">Duration</p>
                  <p className="text-slate-900 font-bold">{appt.durationMinutes} minutes</p>
                </div>
                <div>
                  <p className="text-slate-600 font-bold text-xs mb-1 uppercase">Room</p>
                  <p className="text-slate-900 font-bold">{appt.room ?? 'Not assigned'}</p>
                </div>
                {appt.assistant && (
                  <div>
                    <p className="text-slate-500 text-xs mb-1">Assistant</p>
                    <p className="text-slate-200 font-medium">{appt.assistant.name}</p>
                  </div>
                )}
                <div>
                  <p className="text-slate-500 text-xs mb-1">Status</p>
                  <span className={STATUS_COLORS[appt.status]}>{appt.status}</span>
                </div>
              </div>

              {appt.notes && (
                <div>
                  <p className="text-xs text-slate-500 mb-1">Notes</p>
                  <p className="text-sm text-slate-300 bg-surface-hover/30 rounded-lg p-3">{appt.notes}</p>
                </div>
              )}

              {/* Medical alerts */}
              {(appt.patient?.medicalHistory?.allergies?.length > 0 || appt.patient?.medicalHistory?.chronicConditions?.length > 0) && (
                <div className="alert-error">
                  <span className="font-semibold">⚠ Medical Alerts: </span>
                  {appt.patient.medicalHistory.allergies.join(', ')}
                  {appt.patient.medicalHistory.chronicConditions.length > 0 && ` · ${appt.patient.medicalHistory.chronicConditions.join(', ')}`}
                </div>
              )}

              {/* Status transitions */}
              {STATUS_TRANSITIONS[appt.status]?.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500 mb-2">Change Status</p>
                  <div className="flex gap-2 flex-wrap">
                    {STATUS_TRANSITIONS[appt.status].map((s) => (
                      <button
                        key={s}
                        onClick={() => statusMutation.mutate(s)}
                        disabled={statusMutation.isPending}
                        id={`btn-status-${s.toLowerCase()}`}
                        className={s === 'CANCELLED' || s === 'NO_SHOW' ? 'btn-danger btn-sm' : 'btn-secondary btn-sm'}
                      >
                        → {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Treatment notes */}
              {appt.treatmentNotes?.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500 mb-2">Treatment Notes</p>
                  {appt.treatmentNotes.map((n: any) => (
                    <div key={n.id} className="p-3 rounded-lg bg-surface-hover/30 border border-surface-border text-sm text-slate-300">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs text-slate-500">{n.authoredBy?.name}</span>
                        {n.isSignedOff && <span className="badge-green text-xs">Signed Off</span>}
                      </div>
                      <p className="line-clamp-3">{n.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button
                onClick={() => { onClose(); navigate(`/appointments/${appt.id}/notes/new`); }}
                className="btn-secondary btn-sm"
                id="btn-add-note"
              >
                <FileText className="w-4 h-4" />
                Add Note
              </button>
              <button onClick={onClose} className="btn-ghost btn-sm">Close</button>
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-slate-900 font-bold">Appointment not found</div>
        )}
      </div>
    </div>
  );
}

export function CalendarPage() {
  const [selectedApptId, setSelectedApptId] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="h-full flex flex-col">
      <div className="page-header mb-6">
        <div>
          <h1 className="page-title">Appointment Calendar</h1>
          <p className="page-subtitle">Schedule and manage clinic appointments</p>
        </div>
      </div>

      <div className="card flex-1 flex flex-col min-h-0 overflow-hidden">
        <AppointmentCalendar
          onNewAppointment={() => navigate('/appointments/new')}
          onAppointmentClick={(id) => setSelectedApptId(id)}
        />
      </div>

      {selectedApptId && (
        <AppointmentDetailModal
          appointmentId={selectedApptId}
          onClose={() => setSelectedApptId(null)}
        />
      )}
    </div>
  );
}
