import React from 'react';
import type { StaffRole } from '../store/authStore';

const ROLE_CONFIG: Record<StaffRole, { label: string; className: string }> = {
  ADMIN:        { label: 'Admin',        className: 'badge-purple' },
  DENTIST:      { label: 'Dentist',      className: 'badge-blue' },
  ASSISTANT:    { label: 'Assistant',    className: 'badge-green' },
  RECEPTIONIST: { label: 'Receptionist', className: 'badge-yellow' },
};

interface RoleBadgeProps {
  role: StaffRole;
}

export function RoleBadge({ role }: RoleBadgeProps) {
  const config = ROLE_CONFIG[role] ?? { label: role, className: 'badge-gray' };
  return <span className={config.className}>{config.label}</span>;
}
