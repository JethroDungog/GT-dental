import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, PenLine, Lock } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { notesApi, appointmentsApi } from '../api/client';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';

const TEETH = Array.from({ length: 32 }, (_, i) => i + 1);

export function NoteEditorPage() {
  const { appointmentId, noteId } = useParams<{ appointmentId?: string; noteId?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const addToast = useUIStore((s) => s.addToast);

  const isEdit = !!noteId;

  // If editing, load existing note
  const [content, setContent] = useState('');
  const [selectedTeeth, setSelectedTeeth] = useState<number[]>([]);
  const [procedureCodes, setProcedureCodes] = useState('');
  const [isInternalOnly, setIsInternalOnly] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  const { data: appointment } = useQuery({
    queryKey: ['appointment', appointmentId],
    queryFn: () => appointmentsApi.get(appointmentId!),
    enabled: !!appointmentId,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      notesApi.create(appointmentId!, {
        patientId: appointment?.patientId,
        content,
        toothNumbers: selectedTeeth,
        procedureCodes: procedureCodes.split(',').map((c) => c.trim()).filter(Boolean),
        isInternalOnly,
      }),
    onSuccess: () => {
      addToast({ type: 'success', title: 'Note created' });
      queryClient.invalidateQueries({ queryKey: ['appointment', appointmentId] });
      navigate(-1);
    },
    onError: (err: Error) => addToast({ type: 'error', title: err.message }),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      notesApi.update(noteId!, {
        content,
        toothNumbers: selectedTeeth,
        procedureCodes: procedureCodes.split(',').map((c) => c.trim()).filter(Boolean),
        isInternalOnly,
      }),
    onSuccess: () => {
      addToast({ type: 'success', title: 'Note updated' });
      queryClient.invalidateQueries({ queryKey: ['patient-notes', appointment?.patientId] });
      navigate(-1);
    },
    onError: (err: Error) => addToast({ type: 'error', title: err.message }),
  });

  const signOffMutation = useMutation({
    mutationFn: () => notesApi.signOff(noteId!),
    onSuccess: () => {
      addToast({ type: 'success', title: 'Note signed off and locked' });
      queryClient.invalidateQueries({ queryKey: ['appointment', appointmentId] });
      navigate(-1);
    },
    onError: (err: Error) => addToast({ type: 'error', title: err.message }),
  });

  const toggleTooth = (n: number) => {
    setSelectedTeeth((prev) =>
      prev.includes(n) ? prev.filter((t) => t !== n) : [...prev, n]
    );
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="max-w-3xl mx-auto animate-fade-in">
      <button onClick={() => navigate(-1)} className="btn-ghost btn-sm mb-6">
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="page-header mb-6">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <PenLine className="w-6 h-6 text-brand-400" />
            {isEdit ? 'Edit' : 'New'} Treatment Note
          </h1>
          {appointment && (
            <p className="page-subtitle">
              {appointment.patient?.firstName} {appointment.patient?.lastName} ·{' '}
              {format(parseISO(appointment.scheduledAt), 'MMM d, yyyy')} ·{' '}
              {appointment.appointmentType}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-6">
        {/* Content */}
        <div className="card">
          <div className="form-group">
            <label className="label">Clinical Note Content</label>
            <textarea
              id="note-content"
              className="textarea"
              rows={10}
              placeholder="Enter detailed clinical observations, procedures performed, findings, and follow-up instructions..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          </div>
        </div>

        {/* Tooth picker */}
        <div className="card">
          <label className="label mb-3">Affected Teeth (Universal Numbering)</label>
          <div className="flex flex-wrap gap-1.5">
            {TEETH.map((n) => (
              <button
                key={n}
                onClick={() => toggleTooth(n)}
                id={`tooth-${n}`}
                className={`w-8 h-8 rounded text-xs font-mono font-semibold transition-all duration-100 border
                  ${selectedTeeth.includes(n)
                    ? 'bg-brand-600 border-brand-500 text-white shadow-glow'
                    : 'border-surface-border text-slate-400 hover:border-slate-500 hover:text-slate-200'
                  }`}
              >
                {n}
              </button>
            ))}
          </div>
          {selectedTeeth.length > 0 && (
            <p className="text-xs text-brand-400 mt-2">
              Selected: Tooth #{selectedTeeth.sort((a, b) => a - b).join(', #')}
            </p>
          )}
        </div>

        {/* Procedure codes */}
        <div className="card">
          <div className="form-group">
            <label className="label">Procedure Codes (comma separated, e.g. D0120, D1110)</label>
            <input
              id="procedure-codes"
              type="text"
              className="input font-mono"
              placeholder="D0120, D1110, D2391"
              value={procedureCodes}
              onChange={(e) => setProcedureCodes(e.target.value)}
            />
          </div>
        </div>

        {/* Options */}
        <div className="card">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              id="internal-only"
              checked={isInternalOnly}
              onChange={(e) => setIsInternalOnly(e.target.checked)}
              className="w-4 h-4 rounded border-surface-border bg-surface text-brand-600"
            />
            <div>
              <span className="text-sm font-medium text-slate-200">Internal Note Only</span>
              <p className="text-xs text-slate-500">Will not be visible in the patient portal</p>
            </div>
          </label>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3">
          <button
            id="btn-save-note"
            disabled={isPending || !content.trim()}
            onClick={() => isEdit ? updateMutation.mutate() : createMutation.mutate()}
            className="btn-primary"
          >
            {isPending ? 'Saving...' : isEdit ? 'Update Note' : 'Save Note'}
          </button>

          {isEdit && user?.role === 'DENTIST' && (
            <button
              id="btn-sign-off"
              onClick={() => signOffMutation.mutate()}
              disabled={signOffMutation.isPending}
              className="btn-secondary flex items-center gap-2"
            >
              <Lock className="w-4 h-4 text-emerald-400" />
              Sign Off & Lock
            </button>
          )}

          <button onClick={() => navigate(-1)} className="btn-ghost">Cancel</button>
        </div>
      </div>
    </div>
  );
}
