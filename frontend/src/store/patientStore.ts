import { create } from 'zustand';

export interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  sex: 'MALE' | 'FEMALE' | 'OTHER';
  phone: string;
  email?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  createdAt: string;
  updatedAt: string;
  medicalHistory?: {
    allergies: string[];
    currentMedications: string[];
    chronicConditions: string[];
    notes?: string;
  };
}

interface PatientState {
  selectedPatientId: string | null;
  searchQuery: string;

  setSelectedPatient: (id: string | null) => void;
  setSearchQuery: (q: string) => void;
}

export const usePatientStore = create<PatientState>()((set) => ({
  selectedPatientId: null,
  searchQuery: '',

  setSelectedPatient: (id) => set({ selectedPatientId: id }),
  setSearchQuery: (q) => set({ searchQuery: q }),
}));
