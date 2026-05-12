import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type StaffRole = 'RECEPTIONIST' | 'ASSISTANT' | 'DENTIST' | 'ADMIN';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  lastActivity: number;

  setAuth: (user: AuthUser, token: string) => void;
  setToken: (token: string) => void;
  clearAuth: () => void;
  updateActivity: () => void;
  isTokenExpired: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      lastActivity: Date.now(),

      setAuth: (user, accessToken) =>
        set({ user, accessToken, lastActivity: Date.now() }),

      setToken: (accessToken) =>
        set({ accessToken, lastActivity: Date.now() }),

      clearAuth: () =>
        set({ user: null, accessToken: null }),

      updateActivity: () =>
        set({ lastActivity: Date.now() }),

      isTokenExpired: () => {
        const { accessToken } = get();
        if (!accessToken) return true;
        try {
          // Decode JWT payload (no verification — server verifies)
          const payload = JSON.parse(atob(accessToken.split('.')[1]));
          return payload.exp * 1000 < Date.now();
        } catch {
          return true;
        }
      },
    }),
    {
      name: 'dental-auth',
      // Only persist user info — not the token (security)
      partialize: (state) => ({ user: state.user }),
    }
  )
);
