import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit2, UserCheck, UserX, X } from 'lucide-react';
import { staffApi } from '../api/client';
import { RoleBadge } from '../components/RoleBadge';
import { useUIStore } from '../store/uiStore';
import { StaffRole } from '../store/authStore';
import { format, parseISO } from 'date-fns';

const ROLES: StaffRole[] = ['RECEPTIONIST', 'ASSISTANT', 'DENTIST', 'ADMIN'];

interface StaffFormData {
  name: string;
  email: string;
  password: string;
  role: StaffRole;
}

function StaffFormModal({
  staff,
  onClose,
}: {
  staff?: any;
  onClose: () => void;
}) {
  const [name, setName] = useState(staff?.name ?? '');
  const [email, setEmail] = useState(staff?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<StaffRole>(staff?.role ?? 'RECEPTIONIST');
  const addToast = useUIStore((s) => s.addToast);
  const queryClient = useQueryClient();

  const isEdit = !!staff;

  const mutation = useMutation({
    mutationFn: () =>
      isEdit
        ? staffApi.update(staff.id, { name, email, role, ...(password ? { password } : {}) })
        : staffApi.create({ name, email, password, role }),
    onSuccess: () => {
      addToast({ type: 'success', title: isEdit ? 'Staff updated' : 'Staff account created' });
      queryClient.invalidateQueries({ queryKey: ['staff'] });
      onClose();
    },
    onError: (err: Error) => addToast({ type: 'error', title: err.message }),
  });

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal max-w-md w-full">
        <div className="modal-header">
          <h2 className="text-lg font-semibold">{isEdit ? 'Edit Staff' : 'New Staff Account'}</h2>
          <button onClick={onClose} className="btn-ghost p-2"><X className="w-5 h-5" /></button>
        </div>
        <div className="modal-body space-y-4">
          <div className="form-group">
            <label className="label">Full Name</label>
            <input id="staff-name" type="text" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Dr. Jane Doe" />
          </div>
          <div className="form-group">
            <label className="label">Email</label>
            <input id="staff-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staff@dental.clinic" />
          </div>
          <div className="form-group">
            <label className="label">{isEdit ? 'New Password (leave blank to keep)' : 'Password'}</label>
            <input id="staff-password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </div>
          <div className="form-group">
            <label className="label">Role</label>
            <select id="staff-role" className="select" value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </div>
        <div className="modal-footer">
          <button
            id="btn-save-staff"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || !name || !email || (!isEdit && password.length < 8)}
            className="btn-primary"
            title={!isEdit && password.length < 8 ? "Password must be at least 8 characters" : ""}
          >
            {mutation.isPending ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Account'}
          </button>
          <button onClick={onClose} className="btn-ghost">Cancel</button>
        </div>
      </div>
    </div>
  );
}

export function StaffManagementPage() {
  const [showForm, setShowForm] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any>(null);
  const addToast = useUIStore((s) => s.addToast);
  const queryClient = useQueryClient();

  const { data: staff, isLoading } = useQuery({
    queryKey: ['staff'],
    queryFn: () => staffApi.list(),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      staffApi.update(id, { isActive }),
    onSuccess: (_, { isActive }) => {
      addToast({ type: 'success', title: `Staff ${isActive ? 'activated' : 'deactivated'}` });
      queryClient.invalidateQueries({ queryKey: ['staff'] });
    },
    onError: (err: Error) => addToast({ type: 'error', title: err.message }),
  });

  return (
    <div className="max-w-5xl mx-auto animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Staff Management</h1>
          <p className="page-subtitle">Manage clinic staff accounts and roles</p>
        </div>
        <button
          id="btn-new-staff"
          onClick={() => { setEditingStaff(null); setShowForm(true); }}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" />
          New Staff
        </button>
      </div>

      <div className="table-container">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {staff?.map((s: any) => (
                <tr key={s.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-600/70 to-purple-600/70 flex items-center justify-center text-xs font-bold text-white">
                        {s.name.charAt(0)}
                      </div>
                      <span className="font-medium text-slate-100">{s.name}</span>
                    </div>
                  </td>
                  <td className="text-slate-400 text-xs">{s.email}</td>
                  <td><RoleBadge role={s.role} /></td>
                  <td>
                    {s.isActive ? (
                      <span className="badge-green">Active</span>
                    ) : (
                      <span className="badge-red">Inactive</span>
                    )}
                  </td>
                  <td className="text-slate-500 text-xs">{format(parseISO(s.createdAt), 'MMM d, yyyy')}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => { setEditingStaff(s); setShowForm(true); }}
                        className="btn-ghost btn-sm p-1.5"
                        id={`btn-edit-staff-${s.id}`}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => toggleMutation.mutate({ id: s.id, isActive: !s.isActive })}
                        disabled={toggleMutation.isPending}
                        className={`btn-sm ${s.isActive ? 'btn-danger' : 'btn-secondary'}`}
                        id={`btn-toggle-staff-${s.id}`}
                      >
                        {s.isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                        {s.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <StaffFormModal
          staff={editingStaff}
          onClose={() => { setShowForm(false); setEditingStaff(null); }}
        />
      )}
    </div>
  );
}
