import { useAuthStore } from '../store/authStore';

const BASE_URL = '/api/v1';

// ─── Core fetch wrapper ────────────────────────────────────────────────────────

async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = useAuthStore.getState().accessToken;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers ?? {}),
  };

  // Don't set Content-Type for multipart (let browser set boundary)
  if (options.body instanceof FormData) {
    delete (headers as Record<string, string>)['Content-Type'];
  }

  const response = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  // Handle 401 — attempt token refresh
  if (response.status === 401) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      // Retry original request with new token
      const newToken = useAuthStore.getState().accessToken;
      const retryHeaders = {
        ...headers,
        Authorization: `Bearer ${newToken ?? ''}`,
      };
      const retry = await fetch(`${BASE_URL}${path}`, {
        ...options,
        headers: retryHeaders,
      });
      if (!retry.ok) {
        useAuthStore.getState().clearAuth();
        window.location.href = '/login';
        throw new Error('Session expired');
      }
      return retry.json() as Promise<T>;
    } else {
      useAuthStore.getState().clearAuth();
      window.location.href = '/login';
      throw new Error('Session expired');
    }
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ error: 'Request failed' }));
    let errorMessage = errorBody.error ?? errorBody.message ?? `HTTP ${response.status}`;
    
    // Handle Zod validation errors (e.g. password too short)
    if (typeof errorMessage === 'object' && errorMessage !== null) {
      if ('fieldErrors' in errorMessage) {
        const firstField = Object.values(errorMessage.fieldErrors)[0] as string[];
        errorMessage = firstField?.[0] ?? 'Validation error';
      } else if ('formErrors' in errorMessage && (errorMessage.formErrors as string[]).length > 0) {
        errorMessage = (errorMessage.formErrors as string[])[0];
      } else {
        errorMessage = JSON.stringify(errorMessage);
      }
    }
    
    throw new Error(errorMessage);
  }

  // Handle empty responses (e.g. 204 No Content)
  const text = await response.text();
  return (text ? JSON.parse(text) : {}) as T;
}

async function tryRefreshToken(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!res.ok) return false;
    const data = await res.json();
    useAuthStore.getState().setToken(data.accessToken);
    return true;
  } catch {
    return false;
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const authApi = {
  login: (email: string, password: string) =>
    apiFetch<{ accessToken: string; user: { id: string; name: string; email: string; role: string } }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) }
    ),

  refresh: () =>
    apiFetch<{ accessToken: string }>('/auth/refresh', {
      method: 'POST',
      credentials: 'include',
    }),

  logout: () =>
    apiFetch('/auth/logout', { method: 'POST', credentials: 'include' }),
};

// ─── Patients ─────────────────────────────────────────────────────────────────

export const patientsApi = {
  list: (params?: { search?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return apiFetch<{ data: any[]; total: number; page: number; limit: number }>(
      `/patients?${qs}`
    );
  },

  get: (id: string) => apiFetch<any>(`/patients/${id}`),

  create: (data: any) =>
    apiFetch<any>('/patients', { method: 'POST', body: JSON.stringify(data) }),

  update: (id: string, data: any) =>
    apiFetch<any>(`/patients/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  getAppointments: (id: string) => apiFetch<any[]>(`/patients/${id}/appointments`),
  getTreatmentNotes: (id: string) => apiFetch<any[]>(`/patients/${id}/treatment-notes`),
  getFiles: (id: string) => apiFetch<any[]>(`/patients/${id}/files`),
  getInvoices: (id: string) => apiFetch<any[]>(`/patients/${id}/invoices`),
  getChart: (id: string) => apiFetch<any[]>(`/patients/${id}/chart`),
};

// ─── Appointments ─────────────────────────────────────────────────────────────

export const appointmentsApi = {
  list: (params?: {
    dateFrom?: string; dateTo?: string; dentistId?: string;
    status?: string; page?: number; limit?: number;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(params ?? {}).forEach(([k, v]) => v && qs.set(k, String(v)));
    return apiFetch<{ data: any[]; total: number }>(`/appointments?${qs}`);
  },

  calendar: (params?: { dateFrom?: string; dateTo?: string; dentistId?: string }) => {
    const qs = new URLSearchParams();
    Object.entries(params ?? {}).forEach(([k, v]) => v && qs.set(k, String(v)));
    return apiFetch<Record<string, Record<string, any[]>>>(`/appointments/calendar?${qs}`);
  },

  get: (id: string) => apiFetch<any>(`/appointments/${id}`),

  create: (data: any) =>
    apiFetch<any>('/appointments', { method: 'POST', body: JSON.stringify(data) }),

  update: (id: string, data: any) =>
    apiFetch<any>(`/appointments/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  cancel: (id: string) =>
    apiFetch(`/appointments/${id}`, { method: 'DELETE' }),
};

// ─── Treatment Notes ──────────────────────────────────────────────────────────

export const notesApi = {
  create: (appointmentId: string, data: any) =>
    apiFetch<any>(`/appointments/${appointmentId}/notes`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (noteId: string, data: any) =>
    apiFetch<any>(`/notes/${noteId}`, { method: 'PUT', body: JSON.stringify(data) }),

  signOff: (noteId: string) =>
    apiFetch<any>(`/notes/${noteId}/sign-off`, { method: 'POST' }),
};

// ─── Dental Chart ─────────────────────────────────────────────────────────────

export const chartApi = {
  addEntry: (patientId: string, data: { toothNumber: number; surface: string; condition: string }) =>
    apiFetch<any>(`/patients/${patientId}/chart`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};

// ─── Files ────────────────────────────────────────────────────────────────────

export const filesApi = {
  upload: (patientId: string, formData: FormData) =>
    apiFetch<any>(`/patients/${patientId}/files`, {
      method: 'POST',
      body: formData,
    }),

  getUrl: (fileId: string) => `${BASE_URL}/files/${fileId}`,

  download: async (fileId: string, filename: string) => {
    const token = useAuthStore.getState().accessToken;
    const response = await fetch(`${BASE_URL}/files/${fileId}`, {
      headers: { Authorization: `Bearer ${token ?? ''}` }
    });
    if (!response.ok) throw new Error('Failed to download file');
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },

  delete: (fileId: string) =>
    apiFetch(`/files/${fileId}`, { method: 'DELETE' }),
};

// ─── Invoices ─────────────────────────────────────────────────────────────────

export const invoicesApi = {
  create: (appointmentId: string, data: any) =>
    apiFetch<any>(`/appointments/${appointmentId}/invoice`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (invoiceId: string, data: any) =>
    apiFetch<any>(`/invoices/${invoiceId}`, { method: 'PUT', body: JSON.stringify(data) }),

  get: (invoiceId: string) => apiFetch<any>(`/invoices/${invoiceId}`),
};

// ─── Staff ────────────────────────────────────────────────────────────────────

export const staffApi = {
  list: (params?: { role?: string; isActive?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.role) qs.set('role', params.role);
    if (params?.isActive !== undefined) qs.set('isActive', String(params.isActive));
    return apiFetch<any[]>(`/staff?${qs.toString()}`);
  },

  create: (data: any) =>
    apiFetch<any>('/staff', { method: 'POST', body: JSON.stringify(data) }),

  update: (id: string, data: any) =>
    apiFetch<any>(`/staff/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  delete: (id: string) => apiFetch(`/staff/${id}`, { method: 'DELETE' }),
};

// ─── Audit Log ────────────────────────────────────────────────────────────────

export const auditApi = {
  list: (params?: {
    tableName?: string; recordId?: string; performedBy?: string;
    action?: string; dateFrom?: string; dateTo?: string;
    page?: number; limit?: number;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(params ?? {}).forEach(([k, v]) => v && qs.set(k, String(v)));
    return apiFetch<{ data: any[]; total: number }>(`/audit-log?${qs}`);
  },
};

// ─── Settings ─────────────────────────────────────────────────────────────────

export const settingsApi = {
  get: () => apiFetch<any>('/settings'),
  update: (data: any) => apiFetch<any>('/settings', { method: 'PUT', body: JSON.stringify(data) }),
};
