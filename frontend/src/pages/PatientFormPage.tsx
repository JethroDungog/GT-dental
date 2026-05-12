import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, User, Phone, Mail, Calendar, MapPin, HeartPulse, AlertCircle, Save } from 'lucide-react';
import { patientsApi } from '../api/client';
import { useUIStore } from '../store/uiStore';
import { z } from 'zod';

const patientFormSchema = z.object({
  firstName: z.string().min(2, 'First name must be at least 2 characters'),
  lastName: z.string().min(2, 'Last name must be at least 2 characters'),
  dateOfBirth: z.string().refine((d) => !isNaN(Date.parse(d)), 'Invalid date of birth'),
  sex: z.enum(['MALE', 'FEMALE', 'OTHER']),
  phone: z.string().min(7, 'Phone number must be at least 7 digits'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  address: z.string().optional(),
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: z.string().optional(),
});

export function PatientFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    dateOfBirth: '',
    sex: 'OTHER',
    phone: '',
    email: '',
    address: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    medicalHistory: {
      allergies: [] as string[],
      chronicConditions: [] as string[],
      currentMedications: [] as string[],
      bloodType: '',
    },
  });

  const { data: patientData, isLoading: isLoadingPatient } = useQuery({
    queryKey: ['patient', id],
    queryFn: () => patientsApi.get(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    if (patientData && isEdit) {
      setForm({
        firstName: patientData.firstName,
        lastName: patientData.lastName,
        dateOfBirth: patientData.dateOfBirth.split('T')[0],
        sex: patientData.sex,
        phone: patientData.phone,
        email: patientData.email || '',
        address: patientData.address || '',
        emergencyContactName: patientData.emergencyContactName || '',
        emergencyContactPhone: patientData.emergencyContactPhone || '',
        medicalHistory: {
          allergies: patientData.medicalHistory?.allergies || [],
          chronicConditions: patientData.medicalHistory?.chronicConditions || [],
          currentMedications: patientData.medicalHistory?.currentMedications || [],
          bloodType: patientData.medicalHistory?.bloodType || '',
        },
      });
    }
  }, [patientData, isEdit]);

  const [tempAllergy, setTempAllergy] = useState('');
  const [tempCondition, setTempCondition] = useState('');
  const [tempMed, setTempMed] = useState('');

  const mutation = useMutation({
    mutationFn: (data: typeof form) => isEdit ? patientsApi.update(id!, data) : patientsApi.create(data),
    onSuccess: (p: any) => {
      addToast({ type: 'success', title: isEdit ? 'Patient updated' : 'Patient created' });
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      queryClient.invalidateQueries({ queryKey: ['patient', id] });
      navigate(`/patients/${p.id}`);
    },
    onError: (err: Error) => addToast({ type: 'error', title: err.message }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Client-side validation using Zod
    const result = patientFormSchema.safeParse(form);
    
    if (!result.success) {
      // Show the first validation error as a toast
      const firstError = result.error.errors[0];
      addToast({ type: 'error', title: 'Validation Error', message: firstError.message });
      return;
    }
    
    mutation.mutate(form);
  };

  const addItem = (field: keyof typeof form.medicalHistory, value: string, setter: (v: string) => void) => {
    if (!value.trim()) return;
    setForm(prev => ({
      ...prev,
      medicalHistory: {
        ...prev.medicalHistory,
        [field]: [...(prev.medicalHistory[field] as string[]), value.trim()]
      }
    }));
    setter('');
  };

  const removeItem = (field: keyof typeof form.medicalHistory, index: number) => {
    setForm(prev => ({
      ...prev,
      medicalHistory: {
        ...prev.medicalHistory,
        [field]: (prev.medicalHistory[field] as string[]).filter((_, i) => i !== index)
      }
    }));
  };

  return (
    <div className="max-w-4xl mx-auto animate-fade-in">
      <button onClick={() => navigate(-1)} className="btn-ghost btn-sm mb-6">
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="page-header mb-8">
        <div>
          <h1 className="page-title">{isEdit ? `Edit ${form.firstName} ${form.lastName}` : 'Register New Patient'}</h1>
          <p className="page-subtitle">{isEdit ? 'Update records and medical history' : 'Enter personal details and medical history'}</p>
        </div>
      </div>

      {isLoadingPatient ? (
        <div className="flex justify-center py-20">
          <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-8 pb-20">
        {/* Personal Info */}
        <section className="card space-y-6">
          <div className="flex items-center gap-2 text-brand-400 mb-2">
            <User className="w-5 h-5" />
            <h2 className="font-bold text-lg">Personal Information</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-400">First Name *</label>
              <input
                type="text"
                className="input"
                value={form.firstName}
                onChange={e => setForm({...form, firstName: e.target.value})}
                placeholder="John"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-400">Last Name *</label>
              <input
                type="text"
                className="input"
                value={form.lastName}
                onChange={e => setForm({...form, lastName: e.target.value})}
                placeholder="Doe"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-400">Date of Birth *</label>
              <input
                type="date"
                className="input"
                value={form.dateOfBirth}
                onChange={e => setForm({...form, dateOfBirth: e.target.value})}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-400">Sex</label>
              <select
                className="input"
                value={form.sex}
                onChange={e => setForm({...form, sex: e.target.value})}
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-400">Phone Number *</label>
              <input
                type="tel"
                className="input"
                value={form.phone}
                onChange={e => setForm({...form, phone: e.target.value})}
                placeholder="+63 912 345 6789"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-400">Email Address</label>
              <input
                type="email"
                className="input"
                value={form.email}
                onChange={e => setForm({...form, email: e.target.value})}
                placeholder="john.doe@example.com"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-400">Home Address</label>
            <textarea
              className="input min-h-[80px] py-2"
              value={form.address}
              onChange={e => setForm({...form, address: e.target.value})}
              placeholder="Full street address, city, and province"
            />
          </div>
        </section>

        {/* Medical History */}
        <section className="card space-y-6">
          <div className="flex items-center gap-2 text-red-400 mb-2">
            <HeartPulse className="w-5 h-5" />
            <h2 className="font-bold text-lg">Medical History & Alerts</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Allergies */}
            <div className="space-y-4">
              <label className="text-sm font-medium text-slate-400 flex items-center gap-2">
                Allergies
                <span className="text-[10px] uppercase bg-red-900/50 text-red-300 px-1.5 py-0.5 rounded">Critical</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  className="input py-1.5"
                  value={tempAllergy}
                  onChange={e => setTempAllergy(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addItem('allergies', tempAllergy, setTempAllergy))}
                  placeholder="Add allergy (e.g. Penicillin)"
                />
                <button
                  type="button"
                  onClick={() => addItem('allergies', tempAllergy, setTempAllergy)}
                  className="btn-secondary px-3"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {form.medicalHistory.allergies.map((item, i) => (
                  <span key={i} className="badge-red flex items-center gap-1.5">
                    {item}
                    <button type="button" onClick={() => removeItem('allergies', i)} className="hover:text-white">×</button>
                  </span>
                ))}
              </div>
            </div>

            {/* Chronic Conditions */}
            <div className="space-y-4">
              <label className="text-sm font-medium text-slate-400">Chronic Conditions</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  className="input py-1.5"
                  value={tempCondition}
                  onChange={e => setTempCondition(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addItem('chronicConditions', tempCondition, setTempCondition))}
                  placeholder="Add condition (e.g. Diabetes)"
                />
                <button
                  type="button"
                  onClick={() => addItem('chronicConditions', tempCondition, setTempCondition)}
                  className="btn-secondary px-3"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {form.medicalHistory.chronicConditions.map((item, i) => (
                  <span key={i} className="badge-yellow flex items-center gap-1.5">
                    {item}
                    <button type="button" onClick={() => removeItem('chronicConditions', i)} className="hover:text-white">×</button>
                  </span>
                ))}
              </div>
            </div>

            {/* Medications */}
            <div className="space-y-4">
              <label className="text-sm font-medium text-slate-400">Current Medications</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  className="input py-1.5"
                  value={tempMed}
                  onChange={e => setTempMed(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addItem('currentMedications', tempMed, setTempMed))}
                  placeholder="Add medication"
                />
                <button
                  type="button"
                  onClick={() => addItem('currentMedications', tempMed, setTempMed)}
                  className="btn-secondary px-3"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {form.medicalHistory.currentMedications.map((item, i) => (
                  <span key={i} className="badge-blue flex items-center gap-1.5">
                    {item}
                    <button type="button" onClick={() => removeItem('currentMedications', i)} className="hover:text-white">×</button>
                  </span>
                ))}
              </div>
            </div>

            {/* Blood Type */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-400">Blood Type</label>
              <select
                className="input"
                value={form.medicalHistory.bloodType}
                onChange={e => setForm({
                  ...form,
                  medicalHistory: { ...form.medicalHistory, bloodType: e.target.value }
                })}
              >
                <option value="">Select blood type</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </select>
            </div>
          </div>
        </section>

        {/* Submit */}
        <div className="fixed bottom-0 left-0 md:left-64 right-0 p-4 bg-surface/80 backdrop-blur-md border-t border-surface-border z-30">
          <div className="max-w-4xl mx-auto flex justify-end gap-3">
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
              {mutation.isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Register Patient'}
            </button>
          </div>
        </div>
      </form>
      )}
    </div>
  );
}
