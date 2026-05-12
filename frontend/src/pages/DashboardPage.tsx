import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, Users, Clock, AlertTriangle, ArrowRight, Activity, Plus } from 'lucide-react';
import { format, isToday, parseISO } from 'date-fns';
import { appointmentsApi, patientsApi } from '../api/client';
import { useAuthStore } from '../store/authStore';
import { usePatientStore } from '../store/patientStore';
import { useNavigate } from 'react-router-dom';

const APPT_STATUS_COLORS: Record<string, string> = {
  SCHEDULED:   'badge-blue',
  CONFIRMED:   'badge-green',
  IN_PROGRESS: 'badge-yellow',
  COMPLETED:   'badge-gray',
  CANCELLED:   'badge-red',
  NO_SHOW:     'badge-orange',
};

const APPT_TYPE_COLORS: Record<string, string> = {
  CONSULTATION: 'text-blue-700 font-bold',
  CLEANING:     'text-emerald-700 font-bold',
  EXTRACTION:   'text-red-700 font-bold',
  FILLING:      'text-yellow-700 font-bold',
  XRAY:         'text-purple-700 font-bold',
  FOLLOWUP:     'text-cyan-700 font-bold',
  OTHER:        'text-slate-700 font-bold',
};

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const { setSearchQuery } = usePatientStore();

  const today = new Date().toISOString().split('T')[0];
  const todayStart = `${today}T00:00:00Z`;
  const todayEnd = `${today}T23:59:59Z`;

  const { data: todayAppts } = useQuery({
    queryKey: ['appointments', 'today', user?.id],
    queryFn: () => appointmentsApi.list({ 
      dateFrom: todayStart, 
      dateTo: todayEnd, 
      limit: 50,
      dentistId: user?.role === 'DENTIST' ? user.id : undefined
    }),
    refetchInterval: 60_000,
  });

  const { data: upcomingAppts } = useQuery({
    queryKey: ['appointments', 'upcoming', user?.id],
    queryFn: () => appointmentsApi.list({
      dateFrom: new Date().toISOString(),
      limit: 6,
      dentistId: user?.role === 'DENTIST' ? user.id : undefined
    }),
    refetchInterval: 60_000,
  });

  const [search, setSearch] = React.useState('');
  const { data: searchResults } = useQuery({
    queryKey: ['patients', 'search', search],
    queryFn: () => patientsApi.list({ search, limit: 5 }),
    enabled: search.length >= 1,
  });

  const stats = [
    {
      label: "Today's Appts",
      value: todayAppts?.total ?? '—',
      icon: Calendar,
      color: 'text-brand-500',
      bg: 'bg-brand-50',
      sub: `${todayAppts?.data?.filter((a: any) => a.status === 'COMPLETED').length ?? 0} done`,
    },
    {
      label: 'Next 7 Days',
      value: upcomingAppts?.total ?? '—',
      icon: Clock,
      color: 'text-emerald-500',
      bg: 'bg-emerald-50',
      sub: user?.role === 'DENTIST' ? 'Your upcoming' : 'Across all dentists',
    },
    {
      label: 'In Progress',
      value: todayAppts?.data?.filter((a: any) => a.status === 'IN_PROGRESS').length ?? 0,
      icon: Activity,
      color: 'text-yellow-500',
      bg: 'bg-yellow-50',
      sub: 'In chair now',
    },
    {
      label: 'No-Shows',
      value: todayAppts?.data?.filter((a: any) => a.status === 'NO_SHOW').length ?? 0,
      icon: AlertTriangle,
      color: 'text-red-500',
      bg: 'bg-red-50',
      sub: 'Follow-up needed',
    },
  ];

  const nextThree = upcomingAppts?.data?.slice(0, 3) ?? [];

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="page-title">
          Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'},
          {' '}<span className="text-gradient">{user?.name?.split(' ')[0]}</span>
        </h1>
        <p className="page-subtitle">
          {format(new Date(), 'EEEE, MMMM d, yyyy')} · Clinic Dashboard
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col gap-3 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div className={`w-9 h-9 rounded-xl ${s.bg} flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`w-5 h-5 ${s.color}`} />
                </div>
                <p className="text-3xl font-extrabold text-slate-900 leading-none">{s.value}</p>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800 leading-snug">{s.label}</p>
                <p className="text-xs font-medium text-slate-500 mt-0.5">{s.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          onClick={() => navigate('/patients/new')}
          className="card flex items-center gap-4 hover:bg-surface-hover/50 transition-colors group"
          id="dash-btn-new-patient"
        >
          <div className="w-12 h-12 rounded-xl bg-brand-600/20 flex items-center justify-center text-brand-400 group-hover:scale-110 transition-transform">
            <Plus className="w-6 h-6" />
          </div>
          <div className="text-left">
            <p className="font-extrabold text-slate-900">Register New Patient</p>
            <p className="text-xs font-semibold text-slate-600">Create a profile and medical history</p>
          </div>
        </button>

        <button
          onClick={() => navigate('/appointments/new')}
          className="card flex items-center gap-4 hover:bg-surface-hover/50 transition-colors group"
          id="dash-btn-book-appt"
        >
          <div className="w-12 h-12 rounded-xl bg-emerald-600/20 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform">
            <Calendar className="w-6 h-6" />
          </div>
          <div className="text-left">
            <p className="font-extrabold text-slate-900">Book Appointment</p>
            <p className="text-xs font-semibold text-slate-600">Schedule a visit for an existing patient</p>
          </div>
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Quick patient search */}
        <div className="card">
          <h2 className="text-base font-semibold text-slate-200 mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-brand-400" />
            Quick Patient Search
          </h2>
          <input
            id="dashboard-patient-search"
            type="search"
            className="input mb-3"
            placeholder="Search by name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search.length >= 1 && (
            <div className="space-y-1">
              {searchResults?.data?.map((p: any) => (
                <Link
                  key={p.id}
                  to={`/patients/${p.id}`}
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg
                    hover:bg-surface-hover transition-colors group"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-200">
                      {p.firstName} {p.lastName}
                    </p>
                    <p className="text-xs text-slate-500">{p.phone}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-brand-400 transition-colors" />
                </Link>
              ))}
              {searchResults?.data?.length === 0 && (
                <p className="text-sm text-slate-500 px-3 py-2">No patients found</p>
              )}
              {(searchResults?.total ?? 0) > 5 && (
                <button
                  onClick={() => { setSearchQuery(search); navigate('/patients'); }}
                  className="text-xs text-brand-400 hover:text-brand-300 px-3 py-1"
                >
                  View all {searchResults?.total} results →
                </button>
              )}
            </div>
          )}
        </div>

        {/* Next appointments */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-200 flex items-center gap-2">
              <Clock className="w-4 h-4 text-brand-400" />
              Next Appointments
            </h2>
            <Link to="/calendar" className="text-xs text-brand-400 hover:text-brand-300">
              View calendar →
            </Link>
          </div>
          <div className="space-y-3">
            {nextThree.length === 0 && (
              <p className="text-sm font-semibold text-slate-500">No upcoming appointments</p>
            )}
            {nextThree.map((appt: any) => (
              <Link
                key={appt.id}
                to={`/appointments/${appt.id}`}
                className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:border-brand-500 hover:bg-brand-50/30 transition-all group shadow-sm bg-white"
              >
                <div className="flex flex-col items-center min-w-[48px] text-center">
                  <span className="text-lg font-extrabold text-slate-900">
                    {format(parseISO(appt.scheduledAt), 'HH:mm')}
                  </span>
                  <span className="text-xs font-bold text-slate-500 uppercase">
                    {format(parseISO(appt.scheduledAt), 'MMM d')}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {appt.patient?.firstName} {appt.patient?.lastName}
                  </p>
                  <p className={`text-xs ${APPT_TYPE_COLORS[appt.appointmentType]}`}>
                    {appt.appointmentType} · Dr. {appt.dentist?.name}
                  </p>
                </div>
                <span className={APPT_STATUS_COLORS[appt.status]}>{appt.status}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Today's full schedule */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-200">
            Today's Schedule
            <span className="ml-2 badge-blue">{todayAppts?.total ?? 0}</span>
          </h2>
          <Link to="/calendar" className="btn-secondary btn-sm">
            Open Calendar
          </Link>
        </div>
        {(todayAppts?.data?.length ?? 0) === 0 ? (
          <p className="text-sm text-slate-500 text-center py-8">No appointments today</p>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Patient</th>
                  <th>Type</th>
                  <th>Dentist</th>
                  <th>Room</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {todayAppts?.data?.map((a: any) => (
                  <tr
                    key={a.id}
                    onClick={() => navigate(`/appointments/${a.id}`)}
                    className="cursor-pointer"
                  >
                    <td className="font-mono text-brand-400">
                      {format(parseISO(a.scheduledAt), 'HH:mm')}
                    </td>
                    <td>
                      <span className="font-medium">{a.patient?.firstName} {a.patient?.lastName}</span>
                    </td>
                    <td>
                      <span className={`text-xs font-medium ${APPT_TYPE_COLORS[a.appointmentType]}`}>
                        {a.appointmentType}
                      </span>
                    </td>
                    <td className="text-slate-600 font-medium">{a.dentist?.name}</td>
                    <td className="text-slate-600 font-medium">{a.room ?? '—'}</td>
                    <td>
                      <span className={APPT_STATUS_COLORS[a.status]}>{a.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
