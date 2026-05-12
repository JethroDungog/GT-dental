import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { AlertTriangle } from 'lucide-react';
import { appointmentsApi, patientsApi } from '../api/client';

/**
 * Chairside Display Mode
 * URL: /chairside?appointmentId=xxx
 *
 * Large-format display for use on a monitor in the treatment room.
 * Shows only: patient name, medical alerts, appointment type, active treatment note.
 * No navigation chrome.
 */
export function ChairsideDisplayPage() {
  const [params] = useSearchParams();
  const appointmentId = params.get('appointmentId');

  const { data: appt, isLoading } = useQuery({
    queryKey: ['appointment', appointmentId],
    queryFn: () => appointmentsApi.get(appointmentId!),
    enabled: !!appointmentId,
    refetchInterval: 30_000,
  });

  if (!appointmentId) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-500 text-lg">
        No appointment selected. Add <code className="mx-1 bg-slate-800 px-2 py-0.5 rounded">?appointmentId=ID</code> to the URL.
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-12 h-12 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!appt) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-xl">
        Appointment not found
      </div>
    );
  }

  const patient = appt.patient;
  const mh = patient?.medicalHistory;
  const hasAlerts = (mh?.allergies?.length ?? 0) > 0 || (mh?.chronicConditions?.length ?? 0) > 0;
  const latestNote = appt.treatmentNotes?.[appt.treatmentNotes.length - 1];

  const APPT_TYPE_BG: Record<string, string> = {
    CONSULTATION: 'from-blue-900 to-blue-800',
    CLEANING:     'from-emerald-900 to-emerald-800',
    EXTRACTION:   'from-red-900 to-red-800',
    FILLING:      'from-yellow-900 to-yellow-800',
    XRAY:         'from-purple-900 to-purple-800',
    FOLLOWUP:     'from-cyan-900 to-cyan-800',
    OTHER:        'from-slate-900 to-slate-800',
  };

  const bgClass = APPT_TYPE_BG[appt.appointmentType] ?? APPT_TYPE_BG.OTHER;

  return (
    <div className={`min-h-screen bg-gradient-to-br ${bgClass} flex flex-col`}>
      {/* Header bar */}
      <div className="bg-black/30 px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-green-400 animate-pulse-soft" />
          <span className="text-white/60 text-sm uppercase tracking-widest font-medium">Chairside</span>
        </div>
        <span className="text-white/40 text-sm font-mono">
          {format(new Date(), 'HH:mm:ss')} · {format(parseISO(appt.scheduledAt), 'MMM d, yyyy')}
        </span>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col items-center justify-center px-8 py-12 gap-8">
        {/* Patient name */}
        <div className="text-center">
          <p className="text-white/50 text-lg uppercase tracking-widest mb-3">Patient</p>
          <h1 className="text-7xl md:text-8xl font-black text-white leading-none tracking-tight drop-shadow-lg">
            {patient?.firstName}
          </h1>
          <h2 className="text-4xl md:text-5xl font-bold text-white/70 mt-2">
            {patient?.lastName}
          </h2>
        </div>

        {/* Appointment type badge */}
        <div className="bg-white/10 border border-white/20 px-8 py-4 rounded-2xl backdrop-blur-sm">
          <p className="text-white/50 text-xs uppercase tracking-widest text-center mb-1">Procedure</p>
          <p className="text-3xl font-bold text-white text-center">{appt.appointmentType}</p>
          <p className="text-white/50 text-sm text-center mt-1">
            Dr. {appt.dentist?.name} · {appt.durationMinutes} min
          </p>
        </div>

        {/* Medical alerts — large, prominent */}
        {hasAlerts && (
          <div className="bg-red-900/80 border-2 border-red-500 rounded-2xl px-8 py-6 w-full max-w-2xl backdrop-blur-sm">
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle className="w-8 h-8 text-red-300" />
              <p className="text-2xl font-bold text-red-100">⚠ MEDICAL ALERTS</p>
            </div>
            {mh?.allergies && mh.allergies.length > 0 && (
              <p className="text-xl text-red-200 mb-2">
                <span className="font-bold text-red-100">Allergies: </span>
                {mh.allergies.join(' · ')}
              </p>
            )}
            {mh?.chronicConditions && mh.chronicConditions.length > 0 && (
              <p className="text-xl text-red-200">
                <span className="font-bold text-red-100">Conditions: </span>
                {mh.chronicConditions.join(' · ')}
              </p>
            )}
          </div>
        )}

        {/* Active treatment note */}
        {latestNote && (
          <div className="bg-black/30 border border-white/10 rounded-2xl px-8 py-6 w-full max-w-2xl backdrop-blur-sm">
            <p className="text-white/40 text-xs uppercase tracking-widest mb-3">Active Treatment Note</p>
            <p className="text-white/90 text-xl leading-relaxed">{latestNote.content}</p>
          </div>
        )}
      </div>
    </div>
  );
}
