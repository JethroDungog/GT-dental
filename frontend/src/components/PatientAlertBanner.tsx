import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface MedicalHistory {
  allergies: string[];
  currentMedications: string[];
  chronicConditions: string[];
  notes?: string;
}

interface PatientAlertBannerProps {
  medicalHistory?: MedicalHistory | null;
}

export function PatientAlertBanner({ medicalHistory }: PatientAlertBannerProps) {
  if (!medicalHistory) return null;

  const hasAlerts =
    medicalHistory.allergies.length > 0 ||
    medicalHistory.chronicConditions.length > 0;

  if (!hasAlerts) return null;

  return (
    <div className="alert-error mb-6 animate-fade-in">
      <AlertTriangle className="w-5 h-5 mt-0.5 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-red-100 mb-2">⚠ Medical Alerts</p>
        {medicalHistory.allergies.length > 0 && (
          <div className="mb-1.5">
            <span className="text-red-300 font-medium">Allergies: </span>
            <span className="text-red-200">{medicalHistory.allergies.join(', ')}</span>
          </div>
        )}
        {medicalHistory.chronicConditions.length > 0 && (
          <div className="mb-1.5">
            <span className="text-red-300 font-medium">Conditions: </span>
            <span className="text-red-200">{medicalHistory.chronicConditions.join(', ')}</span>
          </div>
        )}
        {medicalHistory.currentMedications.length > 0 && (
          <div>
            <span className="text-red-300 font-medium">Medications: </span>
            <span className="text-red-200">{medicalHistory.currentMedications.join(', ')}</span>
          </div>
        )}
      </div>
    </div>
  );
}
