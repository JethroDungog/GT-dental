import React, { useEffect } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import {
  LayoutDashboard, Calendar, Users,
  LogOut, Menu, X, Activity, Settings, Shield, FileText
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';
import { authApi } from '../api/client';
import { Toast } from '../store/uiStore';

// Lucide doesn't have Tooth, use a custom SVG
function ToothIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M12 2C9 2 7 4 7 6c0 2 1 3 1 5s-2 5-2 8c0 2 1 3 2 3s2-2 2-4c0-1 .5-2 2-2s2 1 2 2c0 2 1 4 2 4s2-1 2-3c0-3-2-6-2-8s1-3 1-5c0-2-2-4-5-4z" />
    </svg>
  );
}

const navItems = [
  { to: '/dashboard',  label: 'Dashboard',    icon: LayoutDashboard, roles: ['RECEPTIONIST', 'ASSISTANT', 'DENTIST', 'ADMIN'] },
  { to: '/calendar',   label: 'Calendar',     icon: Calendar,        roles: ['RECEPTIONIST', 'ASSISTANT', 'DENTIST', 'ADMIN'] },
  { to: '/patients',   label: 'Patients',     icon: Users,           roles: ['RECEPTIONIST', 'ASSISTANT', 'DENTIST', 'ADMIN'] },
  { to: '/staff',      label: 'Staff',        icon: Shield,          roles: ['ADMIN'] },
  { to: '/audit-log',  label: 'Audit Log',    icon: Activity,        roles: ['ADMIN'] },
  { to: '/settings',   label: 'Settings',     icon: Settings,        roles: ['ADMIN'] },
];

const INACTIVITY_TIMEOUT = 5 * 60 * 1000; // 5 minutes

function ToastContainer() {
  const { toasts, removeToast } = useUIStore();
  const TOAST_COLORS: Record<Toast['type'], string> = {
    success: 'border-emerald-200 bg-emerald-50',
    error:   'border-red-200 bg-red-50',
    warning: 'border-yellow-200 bg-yellow-50',
    info:    'border-blue-200 bg-blue-50',
  };

  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[200] flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-start gap-3 px-4 py-3 rounded-xl border backdrop-blur-sm
            shadow-glass animate-slide-up ${TOAST_COLORS[t.type]}`}
        >
          <div className="flex-1 min-w-0">
            <p className="font-bold text-sm text-slate-900">
              {typeof t.title === 'string' ? t.title : JSON.stringify(t.title)}
            </p>
            {t.message && (
              <p className="text-xs font-medium text-slate-600 mt-0.5">
                {typeof t.message === 'string' ? t.message : JSON.stringify(t.message)}
              </p>
            )}
          </div>
          <button onClick={() => removeToast(t.id)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function AppLayout({ children }: { children?: React.ReactNode }) {
  const { user, clearAuth, updateActivity } = useAuthStore();
  const { sidebarOpen, toggleSidebar, setSidebarOpen } = useUIStore();
  const location = useLocation();
  const navigate = useNavigate();

  // Inactivity auto-logout
  useEffect(() => {
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    const handler = () => updateActivity();
    events.forEach((e) => window.addEventListener(e, handler, { passive: true }));

    const timer = setInterval(async () => {
      const { lastActivity } = useAuthStore.getState();
      if (Date.now() - lastActivity > INACTIVITY_TIMEOUT) {
        await authApi.logout().catch(() => {});
        clearAuth();
        navigate('/login', { replace: true });
      }
    }, 60_000); // Check every minute

    return () => {
      events.forEach((e) => window.removeEventListener(e, handler));
      clearInterval(timer);
    };
  }, []);

  // Close sidebar on mobile when navigating
  useEffect(() => {
    if (window.innerWidth < 768) setSidebarOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    await authApi.logout().catch(() => {});
    clearAuth();
    navigate('/login', { replace: true });
  };

  const role = user?.role ?? 'RECEPTIONIST';
  const visibleNav = navItems.filter((item) => item.roles.includes(role));

  return (
    <div className="flex h-dvh overflow-hidden bg-surface">
      {/* Sidebar overlay on mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed md:relative z-50 h-full flex flex-col w-64 bg-surface-card border-r border-surface-border
          transition-transform duration-300 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0 md:w-16'}`}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-4 py-5 border-b border-surface-border">
          <div className="w-8 h-8 bg-gradient-to-br from-brand-500 to-blue-400 rounded-lg flex items-center justify-center flex-shrink-0">
            <ToothIcon className="w-5 h-5 text-white" />
          </div>
          {sidebarOpen && (
            <div className="overflow-hidden">
              <p className="text-sm font-extrabold text-slate-900 tracking-tight leading-tight">GT Dental Clinic</p>
              <p className="text-xs font-medium text-slate-500">Clinic Management</p>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto scrollbar-none">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                id={`nav-${item.label.toLowerCase().replace(' ', '-')}`}
                className={`sidebar-link ${active ? 'active' : ''} ${!sidebarOpen ? 'justify-center px-2' : ''}`}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                {sidebarOpen && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* User profile */}
        <div className="border-t border-surface-border p-3">
          {sidebarOpen ? (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-600 to-purple-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                {user?.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-800 truncate">{user?.name}</p>
                <p className="text-xs font-medium text-slate-500 capitalize">{user?.role.toLowerCase()}</p>
              </div>
              <button onClick={handleLogout} className="btn-ghost p-1.5" title="Logout" id="btn-logout">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button onClick={handleLogout} className="btn-ghost w-full justify-center p-2" title="Logout" id="btn-logout">
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="flex items-center gap-3 px-4 py-3 border-b border-surface-border bg-surface-card/50 flex-shrink-0">
          <button
            onClick={toggleSidebar}
            className="btn-ghost p-2"
            id="btn-toggle-sidebar"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="flex-1" />
          <span className="text-xs text-slate-500 hidden sm:block">
            {new Date().toLocaleDateString('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </span>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 animate-fade-in">
          {children || <Outlet />}
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
