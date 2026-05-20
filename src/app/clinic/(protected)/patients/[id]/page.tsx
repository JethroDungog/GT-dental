'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import {
  Phone, Mail, MapPin, Calendar, Users, ClipboardList,
  Activity, ShieldAlert, Trash2, Edit2, Check,
  X, Upload, Download, ArrowLeft, Loader2, DollarSign
} from 'lucide-react'
import Link from 'next/link'
import { format } from 'date-fns'

type Patient = {
  id: string
  first_name: string
  last_name: string
  date_of_birth: string
  sex: 'MALE' | 'FEMALE' | 'OTHER'
  phone: string
  email: string | null
  address: string | null
  emergency_contact_name: string | null
  emergency_contact_phone: string | null
  customer_profile_id: string | null
  created_at: string
}

type MedicalHistory = {
  id: string
  allergies: string[]
  current_medications: string[]
  chronic_conditions: string[]
  notes: string | null
}

type DentalChartEntry = {
  id: string
  tooth_number: number
  surface: 'MESIAL' | 'DISTAL' | 'OCCLUSAL' | 'BUCCAL' | 'LINGUAL'
  condition: 'HEALTHY' | 'CARIES' | 'FILLED' | 'CROWN' | 'MISSING' | 'IMPLANT' | 'WATCH'
  recorded_at: string
  recorded_by_staff?: { name: string } | null
}

type Appointment = {
  id: string
  scheduled_at: string
  duration_minutes: number
  appointment_type: string
  status: string
  notes: string | null
  dentist?: { name: string } | null
}

type FileRecord = {
  id: string
  file_type: 'XRAY' | 'CONSENT' | 'REFERRAL' | 'LAB' | 'OTHER'
  original_filename: string
  storage_path: string
  size_bytes: number
  uploaded_at: string
  uploaded_by_staff?: { name: string } | null
}

type Invoice = {
  id: string
  total_amount: number
  currency: string
  status: 'DRAFT' | 'ISSUED' | 'PAID' | 'CANCELLED'
  issued_at: string | null
  paid_at: string | null
  line_items: Array<{ description: string; amount: number }>
  created_at: string
}

type Staff = {
  id: string
  name: string
}

type PageParams = {
  id: string
}

export default function PatientDetailsPage() {
  const router = useRouter()
  const params = useParams() as PageParams
  const patientId = params.id
  const supabase = createClient()

  // State
  const [activeTab, setActiveTab] = useState<'profile' | 'medical' | 'chart' | 'appointments' | 'files' | 'invoices'>('profile')
  const [loading, setLoading] = useState(true)
  const [currentStaff, setCurrentStaff] = useState<Staff | null>(null)
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  // Data State
  const [patient, setPatient] = useState<Patient | null>(null)
  const [medicalHistory, setMedicalHistory] = useState<MedicalHistory | null>(null)
  const [chartEntries, setChartEntries] = useState<DentalChartEntry[]>([])
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [files, setFiles] = useState<FileRecord[]>([])
  const [invoices, setInvoices] = useState<Invoice[]>([])

  // Edit / Input States
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [profileForm, setProfileForm] = useState({
    firstName: '',
    lastName: '',
    dob: '',
    sex: 'MALE' as 'MALE' | 'FEMALE' | 'OTHER',
    phone: '',
    email: '',
    address: '',
    emergencyName: '',
    emergencyPhone: '',
  })

  const [isEditingMedical, setIsEditingMedical] = useState(false)
  const [medicalForm, setMedicalForm] = useState({
    allergies: [] as string[],
    currentMedications: [] as string[],
    chronicConditions: [] as string[],
    notes: '',
  })
  const [newAllergy, setNewAllergy] = useState('')
  const [newMed, setNewMed] = useState('')
  const [newCondition, setNewCondition] = useState('')

  // Dental Chart Input
  const [chartForm, setChartForm] = useState({
    toothNumber: 1,
    surface: 'OCCLUSAL' as 'MESIAL' | 'DISTAL' | 'OCCLUSAL' | 'BUCCAL' | 'LINGUAL',
    condition: 'HEALTHY' as 'HEALTHY' | 'CARIES' | 'FILLED' | 'CROWN' | 'MISSING' | 'IMPLANT' | 'WATCH',
  })
  const [submittingChart, setSubmittingChart] = useState(false)

  // File Upload State
  const [fileForm, setFileForm] = useState({
    fileType: 'XRAY' as 'XRAY' | 'CONSENT' | 'REFERRAL' | 'LAB' | 'OTHER',
    fileName: '',
    fileSize: 1024 * 500, // mock 500KB
  })
  const [submittingFile, setSubmittingFile] = useState(false)

  // Invoice State
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(false)
  const [invoiceForm, setInvoiceForm] = useState({
    description: '',
    amount: '',
    status: 'ISSUED' as 'DRAFT' | 'ISSUED' | 'PAID' | 'CANCELLED',
  })
  const [submittingInvoice, setSubmittingInvoice] = useState(false)

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true)

        // Get current logged in staff for authors/recorders
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          const { data: staffData } = await supabase
            .from('staff')
            .select('id, name')
            .eq('auth_user_id', user.id)
            .single()
          if (staffData) setCurrentStaff(staffData)
        }

        // Fetch Patient
        const { data: pData, error: pErr } = await supabase
          .from('patients')
          .select('*')
          .eq('id', patientId)
          .single()

        if (pErr || !pData) {
          toast.error('Patient record not found.')
          router.push('/clinic/patients')
          return
        }

        setPatient(pData as Patient)
        setProfileForm({
          firstName: pData.first_name,
          lastName: pData.last_name,
          dob: pData.date_of_birth,
          sex: pData.sex,
          phone: pData.phone,
          email: pData.email || '',
          address: pData.address || '',
          emergencyName: pData.emergency_contact_name || '',
          emergencyPhone: pData.emergency_contact_phone || '',
        })

        // Fetch Medical History
        const { data: mData } = await supabase
          .from('medical_history')
          .select('*')
          .eq('patient_id', patientId)
          .single()

        if (mData) {
          setMedicalHistory(mData as MedicalHistory)
          setMedicalForm({
            allergies: mData.allergies || [],
            currentMedications: mData.current_medications || [],
            chronicConditions: mData.chronic_conditions || [],
            notes: mData.notes || '',
          })
        }

        // Fetch Dental Chart
        const { data: cData } = await supabase
          .from('dental_chart_entries')
          .select('*, recorded_by_staff:staff(name)')
          .eq('patient_id', patientId)
          .order('recorded_at', { ascending: false })

        if (cData) setChartEntries(cData as unknown as DentalChartEntry[])

        // Fetch Appointments
        const { data: aData } = await supabase
          .from('appointments')
          .select('*, dentist:staff!dentist_id(name)')
          .eq('patient_id', patientId)
          .order('scheduled_at', { ascending: false })

        if (aData) setAppointments(aData as unknown as Appointment[])

        // Fetch Files
        const { data: fData } = await supabase
          .from('files')
          .select('*, uploaded_by_staff:staff(name)')
          .eq('patient_id', patientId)
          .order('uploaded_at', { ascending: false })

        if (fData) setFiles(fData as unknown as FileRecord[])

        // Fetch Invoices
        const { data: iData } = await supabase
          .from('invoices')
          .select('*')
          .eq('patient_id', patientId)
          .order('created_at', { ascending: false })

        if (iData) setInvoices(iData as unknown as Invoice[])

        setLoading(false)
      } catch (err) {
        console.error('Error loading patient data:', err)
        toast.error('Failed to load patient records.')
        setLoading(false)
      }
    }

    loadData()
  }, [patientId, supabase, router, refreshTrigger])

  // Handlers
  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault()
    if (!profileForm.firstName.trim() || !profileForm.lastName.trim() || !profileForm.dob || !profileForm.phone.trim()) {
      toast.error('Required fields are missing.')
      return
    }

    try {
      const { error } = await supabase
        .from('patients')
        .update({
          first_name: profileForm.firstName.trim(),
          last_name: profileForm.lastName.trim(),
          date_of_birth: profileForm.dob,
          sex: profileForm.sex,
          phone: profileForm.phone.trim(),
          email: profileForm.email.trim().toLowerCase() || null,
          address: profileForm.address.trim() || null,
          emergency_contact_name: profileForm.emergencyName.trim() || null,
          emergency_contact_phone: profileForm.emergencyPhone.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', patientId)

      if (error) throw error

      toast.success('Patient profile updated!')
      setIsEditingProfile(false)
      setRefreshTrigger((prev) => prev + 1)
    } catch (err: unknown) {
      console.error(err)
      toast.error('Failed to update patient profile.')
    }
  }

  async function handleMedicalSave() {
    try {
      const { error } = await supabase
        .from('medical_history')
        .update({
          allergies: medicalForm.allergies,
          current_medications: medicalForm.currentMedications,
          chronic_conditions: medicalForm.chronicConditions,
          notes: medicalForm.notes || null,
          last_updated_by: currentStaff?.id || null,
          updated_at: new Date().toISOString(),
        })
        .eq('patient_id', patientId)

      if (error) throw error

      toast.success('Medical history updated!')
      setIsEditingMedical(false)
      setRefreshTrigger((prev) => prev + 1)
    } catch (err: unknown) {
      console.error(err)
      toast.error('Failed to update medical history.')
    }
  }

  async function handleAddChartEntry(e: React.FormEvent) {
    e.preventDefault()
    setSubmittingChart(true)
    try {
      // Upsert based on unique constraint (patient_id, tooth_number, surface)
      const { error } = await supabase
        .from('dental_chart_entries')
        .upsert({
          patient_id: patientId,
          tooth_number: chartForm.toothNumber,
          surface: chartForm.surface,
          condition: chartForm.condition,
          recorded_by: currentStaff?.id || '00000000-0000-0000-0000-000000000000',
          recorded_at: new Date().toISOString(),
        })

      if (error) throw error

      toast.success('Dental chart entry recorded!')
      setSubmittingChart(false)
      setRefreshTrigger((prev) => prev + 1)
    } catch (err: unknown) {
      console.error(err)
      toast.error('Failed to save dental chart entry.')
      setSubmittingChart(false)
    }
  }

  async function handleAddFile(e: React.FormEvent) {
    e.preventDefault()
    if (!fileForm.fileName.trim()) {
      toast.error('Please specify a filename.')
      return
    }

    setSubmittingFile(true)
    try {
      const { error } = await supabase
        .from('files')
        .insert({
          patient_id: patientId,
          file_type: fileForm.fileType,
          original_filename: fileForm.fileName.trim(),
          storage_path: `mock/files/${Date.now()}_${fileForm.fileName.trim()}`,
          mime_type: 'application/pdf',
          size_bytes: fileForm.fileSize,
          uploaded_by: currentStaff?.id || null,
        })

      if (error) throw error

      toast.success('File record uploaded successfully!')
      setFileForm({
        fileType: 'XRAY',
        fileName: '',
        fileSize: 1024 * 500,
      })
      setSubmittingFile(false)
      setRefreshTrigger((prev) => prev + 1)
    } catch (err: unknown) {
      console.error(err)
      toast.error('Failed to upload file record.')
      setSubmittingFile(false)
    }
  }

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault()
    const amt = parseFloat(invoiceForm.amount)
    if (!invoiceForm.description.trim() || isNaN(amt) || amt <= 0) {
      toast.error('Please enter a valid description and amount.')
      return
    }

    setSubmittingInvoice(true)
    try {
      // First find or mock an appointment id if we need one (or set one to null if the db schema allows or make a mock appt)
      // Wait, invoices table says:
      // appointment_id UUID UNIQUE NOT NULL REFERENCES appointments(id)
      // Ah! Invoices requires an appointment_id!
      // Let's check: does the patient have any appointments?
      if (appointments.length === 0) {
        toast.error('An invoice can only be created for patients with at least one appointment.')
        setSubmittingInvoice(false)
        return
      }

      const apptId = appointments[0].id

      const { error } = await supabase
        .from('invoices')
        .insert({
          patient_id: patientId,
          appointment_id: apptId,
          line_items: [{ description: invoiceForm.description.trim(), amount: amt }],
          total_amount: amt,
          currency: 'PHP',
          status: invoiceForm.status,
          issued_at: invoiceForm.status === 'ISSUED' || invoiceForm.status === 'PAID' ? new Date().toISOString() : null,
          paid_at: invoiceForm.status === 'PAID' ? new Date().toISOString() : null,
          created_by: currentStaff?.id || null,
        })

      if (error) {
        if (error.code === '23505') {
          throw new Error('An invoice has already been issued for this appointment.')
        }
        throw error
      }

      toast.success('Invoice issued successfully!')
      setInvoiceForm({
        description: '',
        amount: '',
        status: 'ISSUED',
      })
      setIsCreatingInvoice(false)
      setSubmittingInvoice(false)
      setRefreshTrigger((prev) => prev + 1)
    } catch (err: unknown) {
      console.error(err)
      const message = err instanceof Error ? err.message : 'Failed to create invoice.'
      toast.error(message)
      setSubmittingInvoice(false)
    }
  }

  if (loading || !patient) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="spinner animate-spin" size={32} />
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Header */}
      <div className="flex items-start gap-4">
        <Link href="/clinic/patients" className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-all mt-1">
          <ArrowLeft size={20} />
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{patient.last_name}, {patient.first_name}</h1>
            <span className="badge badge-blue capitalize">{patient.sex.toLowerCase()}</span>
            {patient.customer_profile_id && (
              <span className="badge badge-green">Linked Customer Account</span>
            )}
          </div>
          <p className="text-slate-400 mt-1">Patient ID: {patient.id}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-800 overflow-x-auto">
        {(['profile', 'medical', 'chart', 'appointments', 'files', 'invoices'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 font-medium text-sm transition-all border-b-2 capitalize shrink-0 ${
              activeTab === tab
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab === 'chart' ? 'Dental Chart' : tab}
          </button>
        ))}
      </div>

      {/* Tab Contents */}
      <div className="space-y-6">
        {/* Tab 1: Profile */}
        {activeTab === 'profile' && (
          <div className="glass-card p-6 md:p-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-slate-200">Demographic Profile</h2>
              {!isEditingProfile ? (
                <button
                  onClick={() => setIsEditingProfile(true)}
                  className="btn-secondary px-4 py-1.5 flex items-center gap-1.5 text-xs"
                >
                  <Edit2 size={13} /> Edit Profile
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleProfileSave}
                    className="btn-primary px-4 py-1.5 flex items-center gap-1 text-xs bg-emerald-600 hover:bg-emerald-700"
                  >
                    <Check size={13} /> Save
                  </button>
                  <button
                    onClick={() => {
                      setIsEditingProfile(false)
                      // Reset form
                      setProfileForm({
                        firstName: patient.first_name,
                        lastName: patient.last_name,
                        dob: patient.date_of_birth,
                        sex: patient.sex,
                        phone: patient.phone,
                        email: patient.email || '',
                        address: patient.address || '',
                        emergencyName: patient.emergency_contact_name || '',
                        emergencyPhone: patient.emergency_contact_phone || '',
                      })
                    }}
                    className="btn-secondary px-4 py-1.5 flex items-center gap-1 text-xs"
                  >
                    <X size={13} /> Cancel
                  </button>
                </div>
              )}
            </div>

            {isEditingProfile ? (
              <form onSubmit={handleProfileSave} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="form-label">First Name</label>
                  <input
                    type="text"
                    required
                    value={profileForm.firstName}
                    onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="form-label">Last Name</label>
                  <input
                    type="text"
                    required
                    value={profileForm.lastName}
                    onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="form-label">Date of Birth</label>
                  <input
                    type="date"
                    required
                    value={profileForm.dob}
                    onChange={(e) => setProfileForm({ ...profileForm, dob: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="form-label">Sex</label>
                  <select
                    value={profileForm.sex}
                    onChange={(e) => setProfileForm({ ...profileForm, sex: e.target.value as 'MALE' | 'FEMALE' | 'OTHER' })}
                    className="input-field"
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="form-label">Email Address</label>
                  <input
                    type="email"
                    value={profileForm.email}
                    onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="form-label">Address</label>
                  <textarea
                    value={profileForm.address}
                    onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                    className="input-field min-h-[80px]"
                  />
                </div>
                <div>
                  <label className="form-label">Emergency Contact Name</label>
                  <input
                    type="text"
                    value={profileForm.emergencyName}
                    onChange={(e) => setProfileForm({ ...profileForm, emergencyName: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="form-label">Emergency Contact Phone</label>
                  <input
                    type="tel"
                    value={profileForm.emergencyPhone}
                    onChange={(e) => setProfileForm({ ...profileForm, emergencyPhone: e.target.value })}
                    className="input-field"
                  />
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Calendar className="text-slate-500 shrink-0" size={18} />
                    <div>
                      <p className="text-xs text-slate-500">Date of Birth</p>
                      <p className="text-sm font-medium">{format(new Date(patient.date_of_birth), 'MMMM d, yyyy')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="text-slate-500 shrink-0" size={18} />
                    <div>
                      <p className="text-xs text-slate-500">Phone</p>
                      <p className="text-sm font-medium">{patient.phone}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="text-slate-500 shrink-0" size={18} />
                    <div>
                      <p className="text-xs text-slate-500">Email</p>
                      <p className="text-sm font-medium">{patient.email || '—'}</p>
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <MapPin className="text-slate-500 shrink-0 mt-0.5" size={18} />
                    <div>
                      <p className="text-xs text-slate-500">Address</p>
                      <p className="text-sm font-medium leading-relaxed">{patient.address || '—'}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Users className="text-slate-500 shrink-0 mt-0.5" size={18} />
                    <div>
                      <p className="text-xs text-slate-500">Emergency Contact</p>
                      <p className="text-sm font-medium leading-relaxed">
                        {patient.emergency_contact_name
                          ? `${patient.emergency_contact_name} (${patient.emergency_contact_phone || 'No phone'})`
                          : '—'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Medical History */}
        {activeTab === 'medical' && (
          <div className="glass-card p-6 md:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h2 className="text-lg font-bold text-slate-200">Medical History</h2>
              {!isEditingMedical ? (
                <button
                  onClick={() => setIsEditingMedical(true)}
                  className="btn-secondary px-4 py-1.5 flex items-center gap-1.5 text-xs"
                >
                  <Edit2 size={13} /> Edit History
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleMedicalSave}
                    className="btn-primary px-4 py-1.5 flex items-center gap-1 text-xs bg-emerald-600 hover:bg-emerald-700"
                  >
                    <Check size={13} /> Save History
                  </button>
                  <button
                    onClick={() => {
                      setIsEditingMedical(false)
                      setMedicalForm({
                        allergies: medicalHistory?.allergies || [],
                        currentMedications: medicalHistory?.current_medications || [],
                        chronicConditions: medicalHistory?.chronic_conditions || [],
                        notes: medicalHistory?.notes || '',
                      })
                    }}
                    className="btn-secondary px-4 py-1.5 flex items-center gap-1 text-xs"
                  >
                    <X size={13} /> Cancel
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Allergies */}
              <div className="glass-card p-4 space-y-3" style={{ background: 'rgba(255,255,255,0.02)' }}>
                <div className="flex items-center gap-2 text-red-400 font-semibold text-sm">
                  <ShieldAlert size={16} /> Allergies
                </div>
                {isEditingMedical && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newAllergy}
                      onChange={(e) => setNewAllergy(e.target.value)}
                      placeholder="Add allergy"
                      className="input-field text-xs py-1 px-2.5"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newAllergy.trim()) {
                          setMedicalForm({
                            ...medicalForm,
                            allergies: [...medicalForm.allergies, newAllergy.trim()],
                          })
                          setNewAllergy('')
                        }
                      }}
                      className="btn-primary px-3 py-1 text-xs shrink-0"
                    >
                      Add
                    </button>
                  </div>
                )}
                <ul className="space-y-2">
                  {medicalForm.allergies.length === 0 ? (
                    <li className="text-xs text-slate-500 italic">No allergies reported</li>
                  ) : (
                    medicalForm.allergies.map((a, i) => (
                      <li key={i} className="flex items-center justify-between bg-red-500/5 text-red-300 text-xs px-2.5 py-1.5 rounded-lg border border-red-500/10">
                        {a}
                        {isEditingMedical && (
                          <button
                            type="button"
                            onClick={() => {
                              setMedicalForm({
                                ...medicalForm,
                                allergies: medicalForm.allergies.filter((_, idx) => idx !== i),
                              })
                            }}
                            className="text-red-400 hover:text-red-300 shrink-0 ml-2"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </li>
                    ))
                  )}
                </ul>
              </div>

              {/* Chronic Conditions */}
              <div className="glass-card p-4 space-y-3" style={{ background: 'rgba(255,255,255,0.02)' }}>
                <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
                  <Activity size={16} /> Chronic Conditions
                </div>
                {isEditingMedical && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCondition}
                      onChange={(e) => setNewCondition(e.target.value)}
                      placeholder="Add condition"
                      className="input-field text-xs py-1 px-2.5"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newCondition.trim()) {
                          setMedicalForm({
                            ...medicalForm,
                            chronicConditions: [...medicalForm.chronicConditions, newCondition.trim()],
                          })
                          setNewCondition('')
                        }
                      }}
                      className="btn-primary px-3 py-1 text-xs shrink-0"
                    >
                      Add
                    </button>
                  </div>
                )}
                <ul className="space-y-2">
                  {medicalForm.chronicConditions.length === 0 ? (
                    <li className="text-xs text-slate-500 italic">No chronic conditions reported</li>
                  ) : (
                    medicalForm.chronicConditions.map((c, i) => (
                      <li key={i} className="flex items-center justify-between bg-amber-500/5 text-amber-300 text-xs px-2.5 py-1.5 rounded-lg border border-amber-500/10">
                        {c}
                        {isEditingMedical && (
                          <button
                            type="button"
                            onClick={() => {
                              setMedicalForm({
                                ...medicalForm,
                                chronicConditions: medicalForm.chronicConditions.filter((_, idx) => idx !== i),
                              })
                            }}
                            className="text-amber-400 hover:text-amber-300 shrink-0 ml-2"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </li>
                    ))
                  )}
                </ul>
              </div>

              {/* Medications */}
              <div className="glass-card p-4 space-y-3" style={{ background: 'rgba(255,255,255,0.02)' }}>
                <div className="flex items-center gap-2 text-teal-400 font-semibold text-sm">
                  <ClipboardList size={16} /> Current Medications
                </div>
                {isEditingMedical && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newMed}
                      onChange={(e) => setNewMed(e.target.value)}
                      placeholder="Add medication"
                      className="input-field text-xs py-1 px-2.5"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newMed.trim()) {
                          setMedicalForm({
                            ...medicalForm,
                            currentMedications: [...medicalForm.currentMedications, newMed.trim()],
                          })
                          setNewMed('')
                        }
                      }}
                      className="btn-primary px-3 py-1 text-xs shrink-0"
                    >
                      Add
                    </button>
                  </div>
                )}
                <ul className="space-y-2">
                  {medicalForm.currentMedications.length === 0 ? (
                    <li className="text-xs text-slate-500 italic">No current medications</li>
                  ) : (
                    medicalForm.currentMedications.map((m, i) => (
                      <li key={i} className="flex items-center justify-between bg-teal-500/5 text-teal-300 text-xs px-2.5 py-1.5 rounded-lg border border-teal-500/10">
                        {m}
                        {isEditingMedical && (
                          <button
                            type="button"
                            onClick={() => {
                              setMedicalForm({
                                ...medicalForm,
                                currentMedications: medicalForm.currentMedications.filter((_, idx) => idx !== i),
                              })
                            }}
                            className="text-teal-400 hover:text-teal-300 shrink-0 ml-2"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>

            {/* Medical Notes */}
            <div className="space-y-2">
              <label className="form-label font-bold text-slate-300 text-sm">Clinical/Medical Notes</label>
              {isEditingMedical ? (
                <textarea
                  value={medicalForm.notes}
                  onChange={(e) => setMedicalForm({ ...medicalForm, notes: e.target.value })}
                  className="input-field min-h-[120px]"
                  placeholder="Enter medical/dental history notes"
                />
              ) : (
                <div className="p-4 rounded-xl text-slate-400 text-sm leading-relaxed"
                  style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-subtle)' }}>
                  {medicalForm.notes || <span className="italic text-slate-600">No medical notes recorded.</span>}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Dental Chart */}
        {activeTab === 'chart' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Record New Entry Form */}
            <div className="glass-card p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-200">Log Dental Chart Entry</h2>
              <form onSubmit={handleAddChartEntry} className="space-y-4">
                <div>
                  <label className="form-label">Tooth Number (1 - 32)</label>
                  <input
                    type="number"
                    min={1}
                    max={32}
                    required
                    value={chartForm.toothNumber}
                    onChange={(e) => setChartForm({ ...chartForm, toothNumber: parseInt(e.target.value) || 1 })}
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="form-label">Tooth Surface</label>
                  <select
                    value={chartForm.surface}
                    onChange={(e) => setChartForm({ ...chartForm, surface: e.target.value as 'MESIAL' | 'DISTAL' | 'OCCLUSAL' | 'BUCCAL' | 'LINGUAL' })}
                    className="input-field"
                  >
                    <option value="OCCLUSAL">Occlusal (Chewing)</option>
                    <option value="MESIAL">Mesial (Front side)</option>
                    <option value="DISTAL">Distal (Back side)</option>
                    <option value="BUCCAL">Buccal (Cheek side)</option>
                    <option value="LINGUAL">Lingual (Tongue side)</option>
                  </select>
                </div>

                <div>
                  <label className="form-label">Condition</label>
                  <select
                    value={chartForm.condition}
                    onChange={(e) => setChartForm({ ...chartForm, condition: e.target.value as 'HEALTHY' | 'CARIES' | 'FILLED' | 'CROWN' | 'MISSING' | 'IMPLANT' | 'WATCH' })}
                    className="input-field"
                  >
                    <option value="HEALTHY">Healthy</option>
                    <option value="CARIES">Caries (Cavity)</option>
                    <option value="FILLED">Filled (Restored)</option>
                    <option value="CROWN">Crown</option>
                    <option value="MISSING">Missing</option>
                    <option value="IMPLANT">Implant</option>
                    <option value="WATCH">Watch / Review</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={submittingChart}
                  className="btn-primary w-full py-2 flex items-center justify-center gap-2"
                >
                  {submittingChart && <Loader2 className="animate-spin animate-spin-fast" size={16} />}
                  Save Entry
                </button>
              </form>
            </div>

            {/* Entries List */}
            <div className="glass-card p-6 lg:col-span-2 space-y-4">
              <h2 className="text-base font-bold text-slate-200">Dental Chart History</h2>
              <div className="overflow-x-auto">
                <table className="data-table text-xs">
                  <thead>
                    <tr>
                      <th>Tooth</th>
                      <th>Surface</th>
                      <th>Condition</th>
                      <th>Recorded By</th>
                      <th>Recorded At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chartEntries.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-12 text-slate-500 italic">
                          No dental chart logs yet. Record a tooth condition to start.
                        </td>
                      </tr>
                    ) : (
                      chartEntries.map((c) => (
                        <tr key={c.id}>
                          <td className="font-semibold text-slate-300">Tooth #{c.tooth_number}</td>
                          <td className="capitalize text-slate-400">{c.surface.toLowerCase()}</td>
                          <td>
                            <span className={`badge ${
                              c.condition === 'HEALTHY' ? 'badge-green' :
                              c.condition === 'CARIES' ? 'badge-red' :
                              c.condition === 'FILLED' ? 'badge-teal' :
                              c.condition === 'CROWN' ? 'badge-blue' :
                              c.condition === 'WATCH' ? 'badge-yellow' : 'badge-gray'
                            } capitalize`}>
                              {c.condition.toLowerCase()}
                            </span>
                          </td>
                          <td className="text-slate-400">{c.recorded_by_staff?.name || 'Unknown'}</td>
                          <td className="text-slate-500">{format(new Date(c.recorded_at), 'MMM d, yyyy h:mm a')}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Appointments */}
        {activeTab === 'appointments' && (
          <div className="glass-card p-6 md:p-8 space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-200">Appointment Records</h2>
              <Link href="/clinic/calendar" className="btn-primary px-4 py-1.5 text-xs flex items-center gap-1">
                <Calendar size={13} /> Book Appointment
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Scheduled At</th>
                    <th>Dentist</th>
                    <th>Type</th>
                    <th>Duration</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-12 text-slate-500 italic">
                        No appointments found for this patient.
                      </td>
                    </tr>
                  ) : (
                    appointments.map((a) => (
                      <tr key={a.id}>
                        <td className="font-medium text-slate-300">
                          {format(new Date(a.scheduled_at), 'MMM d, yyyy · h:mm a')}
                        </td>
                        <td className="text-slate-400">{a.dentist?.name || '—'}</td>
                        <td className="capitalize text-slate-400">{a.appointment_type.replace('_', ' ').toLowerCase()}</td>
                        <td className="text-slate-400">{a.duration_minutes} mins</td>
                        <td>
                          <span className={`badge ${
                            a.status === 'COMPLETED' ? 'badge-gray' :
                            a.status === 'CONFIRMED' ? 'badge-green' :
                            a.status === 'CANCELLED' ? 'badge-red' : 'badge-blue'
                          } capitalize`}>
                            {a.status.toLowerCase()}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 5: Files */}
        {activeTab === 'files' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Upload File Form */}
            <div className="glass-card p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-200">Attach Document / X-Ray</h2>
              <form onSubmit={handleAddFile} className="space-y-4">
                <div>
                  <label className="form-label">Document Name</label>
                  <input
                    type="text"
                    required
                    value={fileForm.fileName}
                    onChange={(e) => setFileForm({ ...fileForm, fileName: e.target.value })}
                    placeholder="e.g. Panoramic X-Ray"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="form-label">File Type</label>
                  <select
                    value={fileForm.fileType}
                    onChange={(e) => setFileForm({ ...fileForm, fileType: e.target.value as 'XRAY' | 'CONSENT' | 'REFERRAL' | 'LAB' | 'OTHER' })}
                    className="input-field"
                  >
                    <option value="XRAY">X-Ray Image</option>
                    <option value="CONSENT">Consent Form</option>
                    <option value="REFERRAL">Referral Letter</option>
                    <option value="LAB">Lab Report</option>
                    <option value="OTHER">Other Doc</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={submittingFile}
                  className="btn-primary w-full py-2 flex items-center justify-center gap-2"
                >
                  <Upload size={14} /> Upload Mock Document
                </button>
              </form>
            </div>

            {/* Files List */}
            <div className="glass-card p-6 lg:col-span-2 space-y-4">
              <h2 className="text-base font-bold text-slate-200">Uploaded Files</h2>
              <div className="overflow-x-auto">
                <table className="data-table text-xs">
                  <thead>
                    <tr>
                      <th>Filename</th>
                      <th>Type</th>
                      <th>Size</th>
                      <th>Uploaded By</th>
                      <th>Uploaded At</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {files.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-12 text-slate-500 italic">
                          No uploaded documents for this patient.
                        </td>
                      </tr>
                    ) : (
                      files.map((f) => (
                        <tr key={f.id}>
                          <td className="font-semibold text-slate-300">{f.original_filename}</td>
                          <td>
                            <span className="badge badge-blue capitalize">{f.file_type.toLowerCase()}</span>
                          </td>
                          <td className="text-slate-400">{(f.size_bytes / 1024).toFixed(0)} KB</td>
                          <td className="text-slate-400">{f.uploaded_by_staff?.name || '—'}</td>
                          <td className="text-slate-500">{format(new Date(f.uploaded_at), 'MMM d, yyyy')}</td>
                          <td>
                            <a
                              href="#"
                              onClick={(e) => {
                                e.preventDefault()
                                toast.success('Mock download triggered successfully!')
                              }}
                              className="text-blue-400 hover:text-blue-300 flex items-center gap-1"
                            >
                              <Download size={13} /> Download
                            </a>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 6: Invoices */}
        {activeTab === 'invoices' && (
          <div className="glass-card p-6 md:p-8 space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-200">Patient Invoices</h2>
              <button
                onClick={() => setIsCreatingInvoice(true)}
                className="btn-primary px-4 py-1.5 text-xs flex items-center gap-1"
              >
                <DollarSign size={13} /> Issue Invoice
              </button>
            </div>

            {/* Create Invoice Modal/Form */}
            {isCreatingInvoice && (
              <div className="p-4 rounded-xl border border-blue-500/20 bg-blue-600/5 space-y-4 max-w-md">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <h3 className="font-bold text-slate-300 text-sm">Issue New Invoice</h3>
                  <button onClick={() => setIsCreatingInvoice(false)} className="text-slate-500 hover:text-slate-300">
                    <X size={15} />
                  </button>
                </div>
                <form onSubmit={handleCreateInvoice} className="space-y-3 text-sm">
                  <div>
                    <label className="form-label">Service Description</label>
                    <input
                      type="text"
                      required
                      value={invoiceForm.description}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, description: e.target.value })}
                      placeholder="e.g. Tooth Cleaning & Consultation"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="form-label">Amount (PHP)</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={invoiceForm.amount}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, amount: e.target.value })}
                      placeholder="e.g. 1500"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="form-label">Status</label>
                    <select
                      value={invoiceForm.status}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, status: e.target.value as 'DRAFT' | 'ISSUED' | 'PAID' | 'CANCELLED' })}
                      className="input-field"
                    >
                      <option value="ISSUED">Issued (Unpaid)</option>
                      <option value="PAID">Paid</option>
                      <option value="DRAFT">Draft</option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsCreatingInvoice(false)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submittingInvoice}
                      className="btn-primary px-4 py-1.5 text-xs flex items-center gap-1"
                    >
                      {submittingInvoice && <Loader2 className="animate-spin" size={13} />}
                      Create Invoice
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice ID</th>
                    <th>Service</th>
                    <th>Total Amount</th>
                    <th>Status</th>
                    <th>Issued At</th>
                    <th>Paid At</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-12 text-slate-500 italic">
                        No invoices generated for this patient.
                      </td>
                    </tr>
                  ) : (
                    invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="font-mono text-xs text-slate-400">{inv.id.substring(0, 8)}...</td>
                        <td className="text-slate-300 font-medium">
                          {inv.line_items?.[0]?.description || 'Dental Treatment'}
                        </td>
                        <td className="font-semibold text-slate-300">
                          {inv.total_amount.toLocaleString('en-US', { style: 'currency', currency: inv.currency })}
                        </td>
                        <td>
                          <span className={`badge ${
                            inv.status === 'PAID' ? 'badge-green' :
                            inv.status === 'ISSUED' ? 'badge-yellow' : 'badge-red'
                          } capitalize`}>
                            {inv.status.toLowerCase()}
                          </span>
                        </td>
                        <td className="text-slate-400">
                          {inv.issued_at ? format(new Date(inv.issued_at), 'MMM d, yyyy') : '—'}
                        </td>
                        <td className="text-slate-400">
                          {inv.paid_at ? format(new Date(inv.paid_at), 'MMM d, yyyy') : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
