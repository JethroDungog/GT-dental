import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, parseISO, differenceInYears } from 'date-fns';
import { ArrowLeft, Phone, Mail, MapPin, User, AlertTriangle, Calendar, FileText, Activity, Receipt, Edit2 } from 'lucide-react';
import { patientsApi } from '../api/client';
import { PatientAlertBanner } from '../components/PatientAlertBanner';
import { DentalChart } from '../components/DentalChart';
import { FileUploader } from '../components/FileUploader';
import { filesApi } from '../api/client';

type Tab = 'overview' | 'appointments' | 'notes' | 'chart' | 'files' | 'invoices';

const TABS: { id: Tab; label: string; icon: React.ComponentType<any> }[] = [
  { id: 'overview',      label: 'Overview',      icon: User },
  { id: 'appointments',  label: 'Appointments',  icon: Calendar },
  { id: 'notes',         label: 'Clinical Notes', icon: FileText },
  { id: 'chart',         label: 'Dental Chart',  icon: Activity },
  { id: 'files',         label: 'Files',         icon: FileText },
  { id: 'invoices',      label: 'Invoices',      icon: Receipt },
];

const APPT_STATUS_COLORS: Record<string, string> = {
  SCHEDULED:   'badge-blue',
  CONFIRMED:   'badge-green',
  IN_PROGRESS: 'badge-yellow',
  COMPLETED:   'badge-gray',
  CANCELLED:   'badge-red',
  NO_SHOW:     'badge-orange',
};

const INVOICE_STATUS: Record<string, string> = {
  DRAFT:     'badge-gray',
  ISSUED:    'badge-blue',
  PAID:      'badge-green',
  CANCELLED: 'badge-red',
};

export function PatientProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<Tab>('overview');

  const { data: patient, isLoading } = useQuery({
    queryKey: ['patient', id],
    queryFn: () => patientsApi.get(id!),
    enabled: !!id,
  });

  const { data: appointments } = useQuery({
    queryKey: ['patient-appointments', id],
    queryFn: () => patientsApi.getAppointments(id!),
    enabled: !!id && activeTab === 'appointments',
  });

  const { data: notes } = useQuery({
    queryKey: ['patient-notes', id],
    queryFn: () => patientsApi.getTreatmentNotes(id!),
    enabled: !!id && activeTab === 'notes',
  });

  const { data: chartEntries } = useQuery({
    queryKey: ['patient-chart', id],
    queryFn: () => patientsApi.getChart(id!),
    enabled: !!id && activeTab === 'chart',
  });

  const { data: files } = useQuery({
    queryKey: ['patient-files', id],
    queryFn: () => patientsApi.getFiles(id!),
    enabled: !!id && activeTab === 'files',
  });

  const { data: invoices } = useQuery({
    queryKey: ['patient-invoices', id],
    queryFn: () => patientsApi.getInvoices(id!),
    enabled: !!id && activeTab === 'invoices',
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!patient) return <div className="text-center text-slate-500 py-16">Patient not found</div>;

  const age = differenceInYears(new Date(), parseISO(patient.dateOfBirth));
  const hasMedicalAlerts = (patient.medicalHistory?.allergies?.length > 0) ||
    (patient.medicalHistory?.chronicConditions?.length > 0);

  return (
    <div className="max-w-6xl mx-auto animate-fade-in">
      {/* Back button */}
      <button onClick={() => navigate(-1)} className="btn-ghost btn-sm mb-6" id="btn-back">
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      {/* Patient Header */}
      <div className="card mb-6">
        {hasMedicalAlerts && <PatientAlertBanner medicalHistory={patient.medicalHistory} />}

        <div className="flex items-start gap-4 flex-wrap">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-600 to-purple-600 flex items-center justify-center text-2xl font-bold text-white flex-shrink-0">
            {patient.firstName?.charAt(0)}{patient.lastName?.charAt(0)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-slate-100">
                {patient.firstName} {patient.lastName}
              </h1>
              {hasMedicalAlerts && (
                <span className="badge-red">
                  <AlertTriangle className="w-3 h-3" />
                  Medical Alerts
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-4 mt-2 text-sm text-slate-400">
              <span>{age} years old · {patient.sex}</span>
              <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" />{patient.phone}</span>
              {patient.email && <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" />{patient.email}</span>}
              {patient.address && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{patient.address}</span>}
            </div>
          </div>
          <div className="flex gap-2">
            <Link to={`/patients/${id}/edit`} className="btn-secondary btn-sm" id="btn-edit-patient">
              <Edit2 className="w-4 h-4" />
              Edit
            </Link>
            <button
              onClick={() => navigate('/appointments/new', { state: { patientId: id } })}
              className="btn-primary btn-sm"
              id="btn-book-appointment"
            >
              <Calendar className="w-4 h-4" />
              Book Appointment
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tab-list">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              id={`tab-${tab.id}`}
              className={`tab flex items-center gap-1.5 ${activeTab === tab.id ? 'active' : ''}`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <div className="animate-fade-in">
        {/* ── Overview ── */}
        {activeTab === 'overview' && (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="card">
              <h3 className="text-sm font-semibold text-slate-300 mb-4">Personal Information</h3>
              <dl className="space-y-3 text-sm">
                {[
                  ['Full Name', `${patient.firstName} ${patient.lastName}`],
                  ['Date of Birth', format(parseISO(patient.dateOfBirth), 'MMMM d, yyyy')],
                  ['Age', `${age} years`],
                  ['Sex', patient.sex],
                  ['Phone', patient.phone],
                  ['Email', patient.email ?? '—'],
                  ['Address', patient.address ?? '—'],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between">
                    <dt className="text-slate-500">{label}</dt>
                    <dd className="text-slate-200 text-right">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="space-y-4">
              <div className="card">
                <h3 className="text-sm font-semibold text-slate-300 mb-4">Emergency Contact</h3>
                <dl className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Name</dt>
                    <dd className="text-slate-200">{patient.emergencyContactName ?? '—'}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Phone</dt>
                    <dd className="text-slate-200">{patient.emergencyContactPhone ?? '—'}</dd>
                  </div>
                </dl>
              </div>

              {patient.medicalHistory && (
                <div className={`card ${hasMedicalAlerts ? 'border-red-800/50' : ''}`}>
                  <h3 className="text-sm font-semibold text-slate-300 mb-4">Medical History</h3>
                  <dl className="space-y-3 text-sm">
                    <div>
                      <dt className="text-slate-500 mb-1">Allergies</dt>
                      <dd>{patient.medicalHistory.allergies.length > 0
                        ? <div className="flex flex-wrap gap-1">{patient.medicalHistory.allergies.map((a: string) => <span key={a} className="badge-red">{a}</span>)}</div>
                        : <span className="text-slate-400">None known</span>}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 mb-1">Conditions</dt>
                      <dd>{patient.medicalHistory.chronicConditions.length > 0
                        ? <div className="flex flex-wrap gap-1">{patient.medicalHistory.chronicConditions.map((c: string) => <span key={c} className="badge-orange">{c}</span>)}</div>
                        : <span className="text-slate-400">None</span>}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 mb-1">Current Medications</dt>
                      <dd>{patient.medicalHistory.currentMedications.length > 0
                        ? patient.medicalHistory.currentMedications.join(', ')
                        : <span className="text-slate-400">None</span>}
                      </dd>
                    </div>
                    {patient.medicalHistory.notes && (
                      <div>
                        <dt className="text-slate-500 mb-1">Notes</dt>
                        <dd className="text-slate-300">{patient.medicalHistory.notes}</dd>
                      </div>
                    )}
                  </dl>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Appointments ── */}
        {activeTab === 'appointments' && (
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-300">Appointment History</h3>
              <button
                onClick={() => navigate('/appointments/new', { state: { patientId: id } })}
                className="btn-primary btn-sm"
              >
                Book Appointment
              </button>
            </div>
            <div className="space-y-3">
              {appointments?.map((a: any) => (
                <Link
                  key={a.id}
                  to={`/appointments/${a.id}`}
                  className="flex items-center gap-4 p-3 rounded-xl border border-surface-border hover:border-slate-600 hover:bg-surface-hover/30 transition-all"
                >
                  <div className="text-center min-w-[64px]">
                    <p className="text-sm font-bold text-slate-100">{format(parseISO(a.scheduledAt), 'HH:mm')}</p>
                    <p className="text-xs text-slate-500">{format(parseISO(a.scheduledAt), 'MMM d, yyyy')}</p>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-200">{a.appointmentType}</p>
                    <p className="text-xs text-slate-500">Dr. {a.dentist?.name} · {a.durationMinutes} min</p>
                  </div>
                  <span className={APPT_STATUS_COLORS[a.status]}>{a.status}</span>
                </Link>
              ))}
              {appointments?.length === 0 && <p className="text-slate-500 text-sm text-center py-8">No appointments yet</p>}
            </div>
          </div>
        )}

        {/* ── Clinical Notes ── */}
        {activeTab === 'notes' && (
          <div className="space-y-4">
            {notes?.map((note: any) => (
              <div key={note.id} className={`card ${note.isInternalOnly ? 'border-yellow-800/50' : ''}`}>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <span className="text-sm font-medium text-slate-200">{note.authoredBy?.name}</span>
                    <span className="text-xs text-slate-500 ml-2">{note.authoredBy?.role}</span>
                    <p className="text-xs text-slate-500 mt-0.5">{format(parseISO(note.createdAt), 'MMM d, yyyy · HH:mm')}</p>
                  </div>
                  <div className="flex gap-2">
                    {note.isSignedOff && <span className="badge-green">Signed Off</span>}
                    {note.isInternalOnly && <span className="badge-yellow">Internal</span>}
                  </div>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{note.content}</p>
                {note.toothNumbers?.length > 0 && (
                  <div className="mt-3 flex gap-2 flex-wrap">
                    <span className="text-xs text-slate-500">Teeth:</span>
                    {note.toothNumbers.map((n: number) => (
                      <span key={n} className="badge-blue text-xs">#{n}</span>
                    ))}
                  </div>
                )}
                {note.procedureCodes?.length > 0 && (
                  <div className="mt-2 flex gap-2 flex-wrap">
                    <span className="text-xs text-slate-500">Codes:</span>
                    {note.procedureCodes.map((c: string) => (
                      <span key={c} className="badge-gray text-xs font-mono">{c}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {notes?.length === 0 && <div className="card text-center text-slate-500 py-12">No clinical notes yet</div>}
          </div>
        )}

        {/* ── Dental Chart ── */}
        {activeTab === 'chart' && (
          <div className="card">
            <DentalChart patientId={id!} entries={chartEntries ?? []} />
          </div>
        )}

        {/* ── Files ── */}
        {activeTab === 'files' && (
          <div className="space-y-6">
            <div className="card">
              <h3 className="text-sm font-semibold text-slate-300 mb-4">Upload File</h3>
              <FileUploader patientId={id!} />
            </div>
            <div className="card">
              <h3 className="text-sm font-semibold text-slate-300 mb-4">Files ({files?.length ?? 0})</h3>
              <div className="space-y-2">
                {files?.map((f: any) => (
                  <button
                    key={f.id}
                    onClick={() => filesApi.download(f.id, f.originalFilename)}
                    type="button"
                    className="w-full text-left flex items-center gap-3 p-3 rounded-lg border border-surface-border hover:border-slate-600 hover:bg-surface-hover/30 transition-all"
                  >
                    <div className="w-8 h-8 rounded bg-surface-hover flex items-center justify-center">
                      <FileText className="w-4 h-4 text-slate-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-slate-200 truncate">{f.originalFilename}</p>
                      <p className="text-xs text-slate-500">
                        {f.fileType} · {(f.sizeBytes / 1024).toFixed(1)} KB · {format(parseISO(f.uploadedAt), 'MMM d, yyyy')}
                      </p>
                    </div>
                    <span className="badge-blue">{f.fileType}</span>
                  </button>
                ))}
                {files?.length === 0 && <p className="text-slate-500 text-sm text-center py-6">No files uploaded</p>}
              </div>
            </div>
          </div>
        )}

        {/* ── Invoices ── */}
        {activeTab === 'invoices' && (
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-300">Invoices</h3>
            </div>
            <div className="space-y-3">
              {invoices?.map((inv: any) => (
                <Link
                  key={inv.id}
                  to={`/invoices/${inv.id}`}
                  className="flex items-center justify-between p-3 rounded-xl border border-surface-border hover:border-slate-600 hover:bg-surface-hover/30 transition-all"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-200">Invoice #{inv.id.slice(-8).toUpperCase()}</p>
                    <p className="text-xs text-slate-500">{inv.appointment?.appointmentType} · {inv.appointment?.scheduledAt ? format(parseISO(inv.appointment.scheduledAt), 'MMM d, yyyy') : ''}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-100">₱{Number(inv.totalAmount).toFixed(2)}</p>
                    <span className={INVOICE_STATUS[inv.status]}>{inv.status}</span>
                  </div>
                </Link>
              ))}
              {invoices?.length === 0 && <p className="text-slate-500 text-sm text-center py-8">No invoices</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
