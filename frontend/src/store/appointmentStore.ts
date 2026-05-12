import { create } from 'zustand';

export type AppointmentStatus =
  | 'SCHEDULED' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

export type AppointmentType =
  | 'CONSULTATION' | 'CLEANING' | 'EXTRACTION' | 'FILLING' | 'XRAY' | 'FOLLOWUP' | 'OTHER';

export interface Appointment {
  id: string;
  patientId: string;
  dentistId: string;
  assistantId?: string;
  scheduledAt: string;
  durationMinutes: number;
  appointmentType: AppointmentType;
  status: AppointmentStatus;
  room?: string;
  notes?: string;
  patient?: { id: string; firstName: string; lastName: string; phone?: string };
  dentist?: { id: string; name: string };
  assistant?: { id: string; name: string } | null;
}

interface AppointmentState {
  selectedDate: string; // ISO date string YYYY-MM-DD
  calendarView: 'week' | 'day';
  selectedDentistId: string | null;
  selectedAppointmentId: string | null;

  setSelectedDate: (date: string) => void;
  setCalendarView: (view: 'week' | 'day') => void;
  setSelectedDentist: (id: string | null) => void;
  setSelectedAppointment: (id: string | null) => void;
}

export const useAppointmentStore = create<AppointmentState>()((set) => ({
  selectedDate: new Date().toISOString().split('T')[0],
  calendarView: 'week',
  selectedDentistId: null,
  selectedAppointmentId: null,

  setSelectedDate: (date) => set({ selectedDate: date }),
  setCalendarView: (view) => set({ calendarView: view }),
  setSelectedDentist: (id) => set({ selectedDentistId: id }),
  setSelectedAppointment: (id) => set({ selectedAppointmentId: id }),
}));
