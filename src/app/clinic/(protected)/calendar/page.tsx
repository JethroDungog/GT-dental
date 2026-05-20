'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import {
  ChevronLeft, ChevronRight, Clock, MapPin, User, Check, X,
  Filter, RefreshCw, Calendar as CalendarIcon, Info
} from 'lucide-react'
import Link from 'next/link'
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, addMonths, subMonths, isSameDay, isSameMonth,
  addDays, subDays, startOfDay, endOfDay
} from 'date-fns'

type Staff = {
  id: string
  name: string
  role: 'RECEPTIONIST' | 'ASSISTANT' | 'DENTIST' | 'ADMIN'
}

type Patient = {
  id: string
  first_name: string
  last_name: string
  phone: string
  email?: string
}

type Appointment = {
  id: string
  patient_id: string
  dentist_id: string
  assistant_id?: string
  scheduled_at: string
  duration_minutes: number
  appointment_type: 'CONSULTATION' | 'CLEANING' | 'EXTRACTION' | 'FILLING' | 'XRAY' | 'FOLLOWUP' | 'ROOT_CANAL' | 'CROWN_BRIDGE' | 'OTHER'
  status: 'SCHEDULED' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'
  room?: string
  notes?: string
  patient: Patient
  dentist: { name: string }
  assistant?: { name: string }
}

export default function CalendarPage() {
  const supabase = createClient()
  const [currentDate, setCurrentDate] = useState<Date>(new Date())
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('month')
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [dentists, setDentists] = useState<Staff[]>([])
  const [loading, setLoading] = useState(true)

  // Filters
  const [selectedDentist, setSelectedDentist] = useState<string>('all')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')

  // Selected Appointment for Modal Details
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [statusToUpdate, setStatusToUpdate] = useState<string>('')
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  useEffect(() => {
    async function loadDentists() {
      try {
        const { data, error } = await supabase
          .from('staff')
          .select('id, name, role')
          .eq('is_active', true)
        
        if (error) throw error
        if (data) {
          setDentists(data.filter(s => s.role === 'DENTIST' || s.role === 'ADMIN') as Staff[])
        }
      } catch (err) {
        console.error('Failed to load dentists:', err)
      }
    }
    loadDentists()
  }, [supabase])

  useEffect(() => {
    async function loadAppointments() {
      setLoading(true)
      try {
        let startRange: Date
        let endRange: Date

        if (viewMode === 'month') {
          startRange = startOfWeek(startOfMonth(currentDate))
          endRange = endOfWeek(endOfMonth(currentDate))
        } else if (viewMode === 'week') {
          startRange = startOfWeek(currentDate)
          endRange = endOfWeek(currentDate)
        } else {
          startRange = startOfDay(currentDate)
          endRange = endOfDay(currentDate)
        }

        const { data, error } = await supabase
          .from('appointments')
          .select('*, patient:patients(id, first_name, last_name, phone, email), dentist:staff!dentist_id(name), assistant:staff!assistant_id(name)')
          .gte('scheduled_at', startRange.toISOString())
          .lte('scheduled_at', endRange.toISOString())
          .order('scheduled_at', { ascending: true })

        if (error) throw error
        setAppointments((data || []) as unknown as Appointment[])
      } catch (err) {
        console.error('Failed to load appointments:', err)
        toast.error('Failed to load appointment schedule.')
      } finally {
        setLoading(false)
      }
    }
    loadAppointments()
  }, [currentDate, viewMode, supabase, refreshTrigger])

  // Update Status Handler
  async function handleStatusChange(appointmentId: string, newStatus: string) {
    if (!newStatus) return
    setUpdatingStatus(true)
    try {
      const { error } = await supabase
        .from('appointments')
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', appointmentId)

      if (error) throw error
      
      toast.success('Appointment status updated!')
      
      // Update locally
      setAppointments(prev => prev.map(a => a.id === appointmentId ? { ...a, status: newStatus as 'SCHEDULED' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW' } : a))
      if (selectedAppointment && selectedAppointment.id === appointmentId) {
        setSelectedAppointment(prev => prev ? { ...prev, status: newStatus as 'SCHEDULED' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW' } : null)
      }
    } catch (err) {
      console.error(err)
      toast.error('Failed to update status.')
    } finally {
      setUpdatingStatus(false)
    }
  }

  // Filtered Appointments
  const filteredAppointments = appointments.filter(a => {
    const dentistMatch = selectedDentist === 'all' || a.dentist_id === selectedDentist
    const statusMatch = selectedStatus === 'all' || a.status === selectedStatus
    return dentistMatch && statusMatch
  })

  // Date Navigations
  const handlePrev = () => {
    if (viewMode === 'month') {
      setCurrentDate(prev => subMonths(prev, 1))
    } else if (viewMode === 'week') {
      setCurrentDate(prev => subDays(prev, 7))
    } else {
      setCurrentDate(prev => subDays(prev, 1))
    }
  }

  const handleNext = () => {
    if (viewMode === 'month') {
      setCurrentDate(prev => addMonths(prev, 1))
    } else if (viewMode === 'week') {
      setCurrentDate(prev => addDays(prev, 7))
    } else {
      setCurrentDate(prev => addDays(prev, 1))
    }
  }

  const handleToday = () => {
    setCurrentDate(new Date())
  }

  // Color styles

  const statusStripColors: Record<string, string> = {
    SCHEDULED: 'bg-blue-500/80 border-blue-400 text-blue-100',
    CONFIRMED: 'bg-emerald-600 border-emerald-500 text-emerald-100',
    IN_PROGRESS: 'bg-cyan-600 border-cyan-500 text-cyan-100',
    COMPLETED: 'bg-slate-600 border-slate-500 text-slate-300',
    CANCELLED: 'bg-rose-900/60 border-rose-800 text-rose-300 line-through',
    NO_SHOW: 'bg-amber-900/60 border-amber-800 text-amber-300',
  }

  // Month View Days Generation
  const monthStart = startOfMonth(currentDate)
  const monthEnd = endOfMonth(monthStart)
  const startDay = startOfWeek(monthStart)
  const endDay = endOfWeek(monthEnd)
  const monthDays = eachDayOfInterval({ start: startDay, end: endDay })

  // Week View Days Generation
  const weekStart = startOfWeek(currentDate)
  const weekEnd = endOfWeek(currentDate)
  const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd })

  // Hourly slots for Week/Day view (8 AM to 6 PM)
  const hourSlots = Array.from({ length: 11 }, (_, i) => i + 8)

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Top Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CalendarIcon className="text-blue-400" />
            Clinic Calendar
          </h1>
          <p className="text-slate-400 text-sm mt-0.5">
            {format(currentDate, viewMode === 'day' ? 'EEEE, MMMM d, yyyy' : 'MMMM yyyy')}
          </p>
        </div>

        {/* View Mode Tabs */}
        <div className="flex items-center gap-1 self-start p-1 rounded-xl bg-slate-900 border border-slate-800">
          <button
            onClick={() => setViewMode('month')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              viewMode === 'month' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Month
          </button>
          <button
            onClick={() => setViewMode('week')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              viewMode === 'week' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Week
          </button>
          <button
            onClick={() => setViewMode('day')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              viewMode === 'day' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Day
          </button>
        </div>
      </div>

      {/* Navigation and Filters Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-950 p-4 rounded-2xl border border-slate-800">
        {/* Navigation Buttons */}
        <div className="flex items-center gap-2">
          <button onClick={handlePrev} className="btn-icon bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800">
            <ChevronLeft size={16} />
          </button>
          <button onClick={handleToday} className="px-3 py-1.5 text-xs font-bold bg-slate-900 border border-slate-800 text-slate-200 rounded-xl hover:bg-slate-800 transition-all">
            Today
          </button>
          <button onClick={handleNext} className="btn-icon bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800">
            <ChevronRight size={16} />
          </button>
          <button onClick={() => setRefreshTrigger(prev => prev + 1)} className="btn-icon bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800 ml-2" title="Refresh">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>

        {/* Dropdown Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter size={12} className="text-slate-500" />
            <span className="text-xs text-slate-400">Dentist:</span>
            <select
              value={selectedDentist}
              onChange={(e) => setSelectedDentist(e.target.value)}
              className="px-2.5 py-1 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-300 focus:outline-none focus:border-blue-500"
            >
              <option value="all">All Dentists</option>
              {dentists.map(d => (
                <option key={d.id} value={d.id}>Dr. {d.name}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Status:</span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="px-2.5 py-1 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-300 focus:outline-none focus:border-blue-500"
            >
              <option value="all">All Statuses</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="NO_SHOW">No Show</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Calendar View Wrapper */}
      <div className="glass-card overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-3">
            <RefreshCw className="animate-spin text-blue-500" size={32} />
            <p className="text-slate-500 text-sm">Loading clinic schedule...</p>
          </div>
        ) : viewMode === 'month' ? (
          /* ========================================================
             MONTH VIEW
             ======================================================== */
          <div className="grid grid-cols-7 border-b border-slate-800/60 bg-slate-950/80">
            {/* Weekdays */}
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} className="py-2.5 text-center text-xs font-bold text-slate-400 uppercase tracking-wider border-r border-slate-800 last:border-r-0">
                {d}
              </div>
            ))}

            {/* Days Grid */}
            <div className="contents">
              {monthDays.map((day, idx) => {
                const dayAppts = filteredAppointments.filter(a => isSameDay(new Date(a.scheduled_at), day))
                const currentMonth = isSameMonth(day, currentDate)
                const isToday = isSameDay(day, new Date())

                return (
                  <div
                    key={idx}
                    className={`min-h-[110px] p-2 border-r border-t border-slate-800/80 flex flex-col justify-between last:border-r-0 hover:bg-slate-900/30 transition-all ${
                      currentMonth ? 'text-slate-100' : 'text-slate-600 bg-slate-950/20'
                    }`}
                  >
                    {/* Day Number Header */}
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        isToday ? 'bg-blue-600 text-white font-bold' : ''
                      }`}>
                        {format(day, 'd')}
                      </span>
                      {dayAppts.length > 0 && (
                        <span className="text-[10px] text-slate-400 font-bold">
                          {dayAppts.length} visit{dayAppts.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>

                    {/* Day Appointments List */}
                    <div className="flex-1 space-y-1 overflow-y-auto max-h-[76px] custom-scrollbar">
                      {dayAppts.map(a => (
                        <button
                          key={a.id}
                          onClick={() => {
                            setSelectedAppointment(a)
                            setStatusToUpdate(a.status)
                          }}
                          className={`w-full text-left text-[10px] px-1.5 py-0.5 rounded border transition-all truncate hover:brightness-125 ${
                            statusStripColors[a.status] || 'bg-slate-700'
                          }`}
                        >
                          <span className="font-bold mr-1">{format(new Date(a.scheduled_at), 'h:mm a')}</span>
                          {a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : 'Unknown'}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ) : viewMode === 'week' ? (
          /* ========================================================
             WEEK VIEW
             ======================================================== */
          <div className="overflow-x-auto">
            <div className="min-w-[800px]">
              {/* Header Days */}
              <div className="grid grid-cols-8 border-b border-slate-800 bg-slate-950/80">
                <div className="py-3 text-center text-xs font-bold text-slate-500 uppercase border-r border-slate-800">
                  Time
                </div>
                {weekDays.map((day, idx) => {
                  const isToday = isSameDay(day, new Date())
                  return (
                    <div
                      key={idx}
                      className={`py-2 text-center border-r border-slate-800 last:border-r-0 ${
                        isToday ? 'bg-blue-900/10' : ''
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-400 uppercase">{format(day, 'eee')}</p>
                      <p className={`text-sm mt-0.5 font-semibold mx-auto w-6 h-6 rounded-full flex items-center justify-center ${
                        isToday ? 'bg-blue-600 text-white font-bold' : 'text-slate-200'
                      }`}>
                        {format(day, 'd')}
                      </p>
                    </div>
                  )
                })}
              </div>

              {/* Time Slots Grid */}
              <div className="relative">
                {hourSlots.map((hour) => (
                  <div key={hour} className="grid grid-cols-8 border-b border-slate-800/50 min-h-[60px] group">
                    {/* Time Column */}
                    <div className="py-2 px-3 text-right text-[11px] font-bold text-slate-500 border-r border-slate-800 bg-slate-950/40">
                      {hour > 12 ? `${hour - 12}:00 PM` : hour === 12 ? '12:00 PM' : `${hour}:00 AM`}
                    </div>

                    {/* Weekday Columns for current hour */}
                    {weekDays.map((day, dIdx) => {
                      const dayAppts = filteredAppointments.filter(a => {
                        const apptDate = new Date(a.scheduled_at)
                        return isSameDay(apptDate, day) && apptDate.getHours() === hour
                      })

                      return (
                        <div
                          key={dIdx}
                          className={`p-1 border-r border-slate-800/40 last:border-r-0 relative group-hover:bg-slate-900/10 transition-all`}
                        >
                          {dayAppts.map(a => (
                            <button
                              key={a.id}
                              onClick={() => {
                                setSelectedAppointment(a)
                                setStatusToUpdate(a.status)
                              }}
                              className={`w-full text-left p-1.5 rounded border text-[10px] transition-all hover:scale-[1.02] shadow-sm flex flex-col justify-between h-full ${
                                statusStripColors[a.status] || 'bg-slate-700'
                              }`}
                            >
                              <div className="font-semibold truncate">
                                {format(new Date(a.scheduled_at), 'h:mm a')}
                              </div>
                              <div className="font-bold truncate mt-0.5">
                                {a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : 'Unknown'}
                              </div>
                              <div className="text-[9px] opacity-90 truncate capitalize mt-0.5">
                                {a.appointment_type.toLowerCase()} · Dr. {a.dentist.name}
                              </div>
                            </button>
                          ))}
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* ========================================================
             DAY VIEW
             ======================================================== */
          <div className="divide-y divide-slate-800">
            <div className="bg-slate-950/80 p-4 border-b border-slate-800 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-300">
                Hourly Timeline for {format(currentDate, 'EEEE, MMMM d, yyyy')}
              </span>
              <span className="text-xs text-slate-500 font-semibold">
                {filteredAppointments.length} Visit{filteredAppointments.length !== 1 ? 's' : ''} Scheduled
              </span>
            </div>

            <div className="divide-y divide-slate-800/50">
              {hourSlots.map((hour) => {
                const hourAppts = filteredAppointments.filter(a => {
                  const apptDate = new Date(a.scheduled_at)
                  return apptDate.getHours() === hour
                })

                return (
                  <div key={hour} className="flex min-h-[70px] hover:bg-slate-900/10 transition-all">
                    {/* Time Label */}
                    <div className="w-28 shrink-0 p-4 border-r border-slate-850 flex items-center justify-end text-xs font-bold text-slate-400 bg-slate-950/30">
                      {hour > 12 ? `${hour - 12}:00 PM` : hour === 12 ? '12:00 PM' : `${hour}:00 AM`}
                    </div>

                    {/* Timeline Cell Contents */}
                    <div className="flex-1 p-2 flex flex-wrap gap-2 items-center">
                      {hourAppts.length === 0 ? (
                        <span className="text-xs text-slate-600 italic pl-2">No appointments</span>
                      ) : (
                        hourAppts.map(a => (
                          <div
                            key={a.id}
                            onClick={() => {
                              setSelectedAppointment(a)
                              setStatusToUpdate(a.status)
                            }}
                            className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer hover:brightness-125 transition-all text-xs w-full max-w-sm ${
                              statusStripColors[a.status] || 'bg-slate-700'
                            }`}
                          >
                            <div>
                              <p className="font-bold flex items-center gap-1">
                                <Clock size={12} />
                                {format(new Date(a.scheduled_at), 'h:mm a')} ({a.duration_minutes}m)
                              </p>
                              <p className="font-semibold text-slate-100 mt-1">
                                {a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : 'Unknown'}
                              </p>
                              <p className="text-[10px] text-slate-300 mt-0.5 capitalize">
                                {a.appointment_type.toLowerCase()} · Dr. {a.dentist.name}
                              </p>
                            </div>
                            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-lg bg-black/30">
                              {a.status}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Appointment Detail Popup Modal */}
      {selectedAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="glass-card w-full max-w-lg overflow-hidden animate-scale-up border border-slate-700">
            {/* Modal Header */}
            <div className="bg-slate-950 p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-slate-100 flex items-center gap-2">
                <Info size={16} className="text-blue-400" />
                Appointment Details
              </h3>
              <button
                onClick={() => setSelectedAppointment(null)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-4">
              {/* Patient Profile Box */}
              <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="w-10 h-10 rounded-full bg-blue-900/30 flex items-center justify-center text-blue-400 shrink-0">
                  <User size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-100">
                    {selectedAppointment.patient.first_name} {selectedAppointment.patient.last_name}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">Phone: {selectedAppointment.patient.phone}</p>
                  {selectedAppointment.patient.email && (
                    <p className="text-xs text-slate-400">Email: {selectedAppointment.patient.email}</p>
                  )}
                  <Link
                    href={`/clinic/patients/${selectedAppointment.patient_id}`}
                    className="text-xs text-blue-400 hover:underline mt-2 inline-block font-semibold"
                  >
                    View Full Medical Records →
                  </Link>
                </div>
              </div>

              {/* Appointment Scheduling Details */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Date & Time</p>
                  <p className="text-sm font-semibold text-slate-200">
                    {format(new Date(selectedAppointment.scheduled_at), 'MMM d, yyyy')}
                  </p>
                  <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                    <Clock size={12} />
                    {format(new Date(selectedAppointment.scheduled_at), 'h:mm a')} ({selectedAppointment.duration_minutes} min)
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Dentist</p>
                  <p className="text-sm font-semibold text-slate-200">Dr. {selectedAppointment.dentist.name}</p>
                  {selectedAppointment.assistant && (
                    <p className="text-xs text-slate-400 mt-0.5">Asst: {selectedAppointment.assistant.name}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Treatment Type</p>
                  <p className="text-sm font-semibold text-slate-200 capitalize">
                    {selectedAppointment.appointment_type.replace('_', ' ').toLowerCase()}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Location / Room</p>
                  <p className="text-sm font-semibold text-slate-200 flex items-center gap-1">
                    <MapPin size={12} className="text-slate-500" />
                    {selectedAppointment.room || 'Clinic Chair 1'}
                  </p>
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1 bg-slate-950 p-3 rounded-xl border border-slate-800">
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Clinical Notes</p>
                <p className="text-xs text-slate-300 mt-1 whitespace-pre-wrap leading-relaxed">
                  {selectedAppointment.notes || 'No notes added for this appointment.'}
                </p>
              </div>

              {/* Status Update Controls */}
              <div className="space-y-2 border-t border-slate-800 pt-4">
                <label className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Update Appointment Status</label>
                <div className="flex items-center gap-3">
                  <select
                    value={statusToUpdate}
                    onChange={(e) => setStatusToUpdate(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs bg-slate-900 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-blue-500"
                  >
                    <option value="SCHEDULED">Scheduled</option>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                    <option value="NO_SHOW">No Show</option>
                  </select>
                  <button
                    onClick={() => handleStatusChange(selectedAppointment.id, statusToUpdate)}
                    disabled={updatingStatus}
                    className="px-4 py-2 text-xs bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 text-white rounded-xl font-bold flex items-center gap-1.5 transition-all shadow"
                  >
                    {updatingStatus ? <RefreshCw className="animate-spin" size={12} /> : <Check size={12} />}
                    Apply
                  </button>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-950 px-6 py-3 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setSelectedAppointment(null)}
                className="px-4 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-xl border border-slate-800 transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
