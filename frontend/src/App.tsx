import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { AppLayout } from './components/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { CalendarPage } from './pages/CalendarPage';
import { PatientListPage } from './pages/PatientListPage';
import { PatientProfilePage } from './pages/PatientProfilePage';
import { PatientFormPage } from './pages/PatientFormPage';
import { AppointmentFormPage } from './pages/AppointmentFormPage';
import { NoteEditorPage } from './pages/NoteEditorPage';
import { InvoiceEditorPage } from './pages/InvoiceEditorPage';
import { StaffManagementPage } from './pages/StaffManagementPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { SettingsPage } from './pages/SettingsPage';
import { ChairsideDisplayPage } from './pages/ChairsideDisplayPage';
import type { StaffRole } from './store/authStore';

// ─── Auth Guard ────────────────────────────────────────────────────────────────

function RequireAuth({ children, roles }: { children: JSX.Element; roles?: StaffRole[] }) {
  const { user, accessToken } = useAuthStore();
  const location = useLocation();

  if (!user || !accessToken) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(user.role as StaffRole)) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <p className="text-4xl font-bold text-red-400">403</p>
          <p className="text-slate-400 mt-2">You don't have permission to view this page.</p>
        </div>
      </div>
    );
  }

  return children;
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const { user, accessToken } = useAuthStore();

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={user && accessToken ? <Navigate to="/dashboard" replace /> : <LoginPage />} />

      {/* Chairside display — no nav chrome */}
      <Route
        path="/chairside"
        element={
          <RequireAuth>
            <ChairsideDisplayPage />
          </RequireAuth>
        }
      />

      {/* Protected routes wrapped in Layout */}
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/patients" element={<PatientListPage />} />
        <Route path="/patients/new" element={<PatientFormPage />} />
        <Route path="/patients/:id" element={<PatientProfilePage />} />
        <Route path="/patients/:id/edit" element={<PatientFormPage />} />
        <Route path="/appointments/new" element={<AppointmentFormPage />} />
        <Route path="/appointments/:appointmentId/notes/new" element={<NoteEditorPage />} />
        <Route path="/appointments/:appointmentId/notes/:noteId/edit" element={<NoteEditorPage />} />
        <Route path="/appointments/:appointmentId/invoice" element={<InvoiceEditorPage />} />
        <Route path="/invoices/:invoiceId" element={<InvoiceEditorPage />} />
        
        {/* Admin only routes */}
        <Route
          path="/staff"
          element={
            <RequireAuth roles={['ADMIN']}>
              <StaffManagementPage />
            </RequireAuth>
          }
        />
        <Route
          path="/audit-log"
          element={
            <RequireAuth roles={['ADMIN']}>
              <AuditLogPage />
            </RequireAuth>
          }
        />
        <Route
          path="/settings"
          element={
            <RequireAuth roles={['ADMIN']}>
              <SettingsPage />
            </RequireAuth>
          }
        />

        {/* Root redirect */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
