import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { format, addDays, startOfWeek, isSameDay, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { appointmentsApi } from '../api/client';
import { useAppointmentStore } from '../store/appointmentStore';

const APPOINTMENT_COLORS: Record<string, string> = {
  CONSULTATION: 'bg-blue-600/80 border-blue-500 text-blue-50',
  CLEANING:     'bg-emerald-600/80 border-emerald-500 text-emerald-50',
  EXTRACTION:   'bg-red-600/80 border-red-500 text-red-50',
  FILLING:      'bg-yellow-600/80 border-yellow-500 text-yellow-50',
  XRAY:         'bg-purple-600/80 border-purple-500 text-purple-50',
  FOLLOWUP:     'bg-cyan-600/80 border-cyan-500 text-cyan-50',
  ROOT_CANAL:   'bg-orange-600/80 border-orange-500 text-orange-50',
  CROWN_BRIDGE: 'bg-indigo-600/80 border-indigo-500 text-indigo-50',
  OTHER:        'bg-slate-600/80 border-slate-500 text-slate-50',
};

// Human-readable label for each appointment type
const TYPE_LABELS: Record<string, string> = {
  CONSULTATION: 'Consultation',
  CLEANING:     'Cleaning',
  EXTRACTION:   'Extraction',
  FILLING:      'Filling',
  XRAY:         'X-Ray',
  FOLLOWUP:     'Follow-up',
  ROOT_CANAL:   'Root Canal',
  CROWN_BRIDGE: 'Crown & Bridge',
  OTHER:        'Other',
};

const HOURS = Array.from({ length: 11 }, (_, i) => i + 8); // 8 AM – 6 PM

interface AppointmentCalendarProps {
  onNewAppointment?: () => void;
  onAppointmentClick?: (id: string) => void;
}

export function AppointmentCalendar({ onNewAppointment, onAppointmentClick }: AppointmentCalendarProps) {
  const { selectedDate, calendarView, setSelectedDate, setCalendarView } = useAppointmentStore();

  // On mobile screens, default to day view
  const isMobile = window.innerWidth < 640;
  const effectiveView = isMobile ? 'day' : calendarView;

  const currentDate = parseISO(selectedDate);
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const days = effectiveView === 'week'
    ? Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
    : [currentDate];

  const dateFrom = format(days[0], 'yyyy-MM-dd') + 'T00:00:00Z';
  const dateTo   = format(days[days.length - 1], 'yyyy-MM-dd') + 'T23:59:59Z';

  const { data: calendarData, isLoading } = useQuery({
    queryKey: ['calendar', dateFrom, dateTo],
    queryFn: () => appointmentsApi.calendar({ dateFrom, dateTo }),
  });

  const navigate = (dir: 1 | -1) => {
    const d = addDays(currentDate, dir * (effectiveView === 'week' ? 7 : 1));
    setSelectedDate(format(d, 'yyyy-MM-dd'));
  };

  const dentists = React.useMemo(() => {
    const map = new Map<string, string>();
    if (!calendarData) return [];
    for (const dateGroup of Object.values(calendarData)) {
      for (const [dentistId, appts] of Object.entries(dateGroup)) {
        if (Array.isArray(appts) && appts.length > 0 && appts[0].dentist) {
          map.set(dentistId, appts[0].dentist.name);
        }
      }
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [calendarData]);

  const getAppts = (date: Date, dentistId: string) => {
    const key = format(date, 'yyyy-MM-dd');
    return calendarData?.[key]?.[dentistId] ?? [];
  };

  const positionAppt = (scheduledAt: string, durationMinutes: number) => {
    const d = parseISO(scheduledAt);
    const hour = d.getHours() + d.getMinutes() / 60;
    const top = (hour - 8) * 64;
    const height = Math.max((durationMinutes / 60) * 64, 32);
    return { top, height };
  };

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button onClick={() => navigate(-1)} className="btn-secondary btn-sm p-2" id="btn-cal-prev">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setSelectedDate(format(new Date(), 'yyyy-MM-dd'))}
            className="btn-secondary btn-sm"
            id="btn-cal-today"
          >
            Today
          </button>
          <button onClick={() => navigate(1)} className="btn-secondary btn-sm p-2" id="btn-cal-next">
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="text-sm font-bold text-slate-900 ml-1">
            {effectiveView === 'week'
              ? `${format(days[0], 'MMM d')} – ${format(days[6], 'MMM d, yyyy')}`
              : format(currentDate, 'EEE, MMM d, yyyy')}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Only show week/day toggle on non-mobile */}
          <div className="hidden sm:flex rounded-lg border border-surface-border overflow-hidden">
            <button
              onClick={() => setCalendarView('week')}
              id="btn-cal-week"
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                calendarView === 'week' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-surface-hover'
              }`}
            >
              Week
            </button>
            <button
              onClick={() => setCalendarView('day')}
              id="btn-cal-day"
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                calendarView === 'day' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-surface-hover'
              }`}
            >
              Day
            </button>
          </div>
          <button className="btn-primary btn-sm" onClick={onNewAppointment} id="btn-new-appointment">
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New</span>
          </button>
        </div>
      </div>

      {/* Legend — scrollable on mobile, hidden underscore names replaced */}
      <div className="flex flex-wrap gap-1.5 mb-3 overflow-x-auto pb-1">
        {Object.entries(APPOINTMENT_COLORS).map(([type, cls]) => (
          <span key={type} className={`px-2 py-0.5 rounded text-xs font-semibold border whitespace-nowrap ${cls}`}>
            {TYPE_LABELS[type] ?? type}
          </span>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          /* On mobile: natural width. On desktop: min-w for week view */
          <div className={effectiveView === 'week' ? 'min-w-[640px]' : 'w-full'}>
            {/* Header row — sticky so it doesn't scroll away */}
            <div className="flex border-b border-slate-200 sticky top-0 bg-white z-20 shadow-sm">
              <div className="w-14 flex-shrink-0" />
              {days.map((day) => (
                <div
                  key={day.toISOString()}
                  onClick={() => { setSelectedDate(format(day, 'yyyy-MM-dd')); setCalendarView('day'); }}
                  className={`flex-1 text-center py-2 cursor-pointer transition-colors hover:bg-slate-50
                    ${isSameDay(day, new Date()) ? 'text-brand-600' : 'text-slate-800'}`}
                >
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wide">{format(day, 'EEE')}</div>
                  <div className={`text-xl font-extrabold mt-0.5 w-9 h-9 flex items-center justify-center mx-auto rounded-full
                    ${isSameDay(day, new Date()) ? 'bg-brand-600 text-white' : 'text-slate-900'}`}>
                    {format(day, 'd')}
                  </div>
                </div>
              ))}
            </div>

            {/* Time grid */}
            <div className="flex">
              {/* Hour labels */}
              <div className="w-14 flex-shrink-0">
                {HOURS.map((h) => (
                  <div key={h} className="h-16 flex items-start justify-end pr-2 pt-1">
                    <span className="text-xs font-bold text-slate-500">
                      {h === 12 ? '12P' : h > 12 ? `${h - 12}P` : `${h}A`}
                    </span>
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {days.map((day) => (
                <div key={day.toISOString()} className="flex-1 border-l border-slate-100 relative">
                  {/* Hour lines */}
                  {HOURS.map((h) => (
                    <div key={h} className="h-16 border-b border-slate-100" />
                  ))}

                  {/* Appointments */}
                  {dentists.flatMap((dentist, index) => {
                    const widthPct = 100 / Math.max(1, dentists.length);
                    const leftPct = index * widthPct;
                    
                    return getAppts(day, dentist.id).map((appt: any) => {
                      const { top, height } = positionAppt(appt.scheduledAt, appt.durationMinutes);
                      const colorClass = APPOINTMENT_COLORS[appt.appointmentType] ?? APPOINTMENT_COLORS.OTHER;
                      return (
                        <div
                          key={appt.id}
                          onClick={() => onAppointmentClick?.(appt.id)}
                          style={{ top, height, left: `${leftPct}%`, width: `${widthPct}%` }}
                          className={`absolute rounded-lg px-1.5 py-1 text-xs
                            border border-white/40 cursor-pointer transition-all duration-100 hover:brightness-110
                            hover:shadow-lg overflow-hidden z-10 ${colorClass}`}
                          title={`${appt.patient?.firstName} ${appt.patient?.lastName} — ${TYPE_LABELS[appt.appointmentType] ?? appt.appointmentType}`}
                        >
                          <div className="font-bold truncate leading-tight">
                            {appt.patient?.firstName} {appt.patient?.lastName}
                          </div>
                          {height > 38 && (
                            <div className="opacity-80 truncate text-xs">
                              {TYPE_LABELS[appt.appointmentType] ?? appt.appointmentType}
                            </div>
                          )}
                        </div>
                      );
                    });
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
