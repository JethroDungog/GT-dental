import Link from 'next/link'
import { Calendar, MessageCircle, Shield, Clock, Star, ChevronRight } from 'lucide-react'

export default function HomePage() {
  return (
    <div className="hero-gradient min-h-screen">
      {/* ── Navigation ── */}
      <nav className="flex items-center justify-between px-6 py-4 max-w-7xl mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-lg">
            <span className="text-white text-lg">🦷</span>
          </div>
          <span className="font-bold text-lg text-white tracking-tight">GT Dental Clinic</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login" className="btn-secondary text-sm px-4 py-2">Sign In</Link>
          <Link href="/register" className="btn-primary text-sm px-4 py-2">Create Account</Link>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="max-w-7xl mx-auto px-6 pt-20 pb-28 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium mb-6"
          style={{ background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.25)', color: '#93c5fd' }}>
          <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
          Now accepting online bookings
        </div>

        <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6 leading-none">
          Your Smile,{' '}
          <span className="gradient-text">Our Priority</span>
        </h1>
        <p className="text-xl text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed">
          Book appointments, view your dental records, and stay connected with our caring team — all from your phone or computer.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/register" className="btn-primary text-base px-8 py-4 animate-pulse-glow">
            Book Your First Appointment
            <ChevronRight size={18} />
          </Link>
          <Link href="/login" className="btn-secondary text-base px-8 py-4">
            Sign In to My Account
          </Link>
        </div>

        {/* Stats */}
        <div className="flex flex-wrap justify-center gap-8 mt-16 text-center">
          {[
            { value: '500+', label: 'Happy Patients' },
            { value: '10+', label: 'Years of Service' },
            { value: '4.9★', label: 'Patient Rating' },
            { value: '24h', label: 'Online Booking' },
          ].map((s) => (
            <div key={s.label} className="px-6">
              <div className="text-3xl font-bold text-white mb-1">{s.value}</div>
              <div className="text-sm text-slate-500">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ── */}
      <section className="max-w-7xl mx-auto px-6 pb-24">
        <h2 className="text-3xl font-bold text-center mb-4">Everything in one place</h2>
        <p className="text-slate-400 text-center mb-12">Manage your dental care online, anytime.</p>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: Calendar,
              color: 'from-blue-500 to-blue-700',
              glow: 'rgba(59,130,246,0.2)',
              title: 'Online Booking',
              desc: 'Request appointments 24/7. Choose your preferred date, time, and service. Get confirmed instantly.',
            },
            {
              icon: MessageCircle,
              color: 'from-teal-500 to-teal-700',
              glow: 'rgba(20,184,166,0.2)',
              title: 'Direct Messaging',
              desc: 'Chat directly with our receptionist. Ask questions, reschedule, or get advice without calling.',
            },
            {
              icon: Shield,
              color: 'from-violet-500 to-violet-700',
              glow: 'rgba(139,92,246,0.2)',
              title: 'Secure Records',
              desc: 'View your appointment history, treatment notes, and invoices securely from your account.',
            },
            {
              icon: Clock,
              color: 'from-amber-500 to-orange-600',
              glow: 'rgba(245,158,11,0.2)',
              title: 'Real-time Updates',
              desc: 'Get notified when your appointment is confirmed, updated, or when our team sends a message.',
            },
            {
              icon: Star,
              color: 'from-pink-500 to-rose-600',
              glow: 'rgba(236,72,153,0.2)',
              title: 'Personal Dashboard',
              desc: 'See upcoming appointments, outstanding invoices, and your dental history at a glance.',
            },
            {
              icon: Shield,
              color: 'from-green-500 to-emerald-600',
              glow: 'rgba(34,197,94,0.2)',
              title: 'Privacy First',
              desc: 'Your data is protected with industry-standard encryption and never shared without consent.',
            },
          ].map((f) => (
            <div key={f.title} className="glass-card p-6 transition-all duration-300 hover:scale-[1.02]"
              style={{ boxShadow: `0 4px 32px ${f.glow}` }}>
              <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${f.color} flex items-center justify-center mb-4 shadow-lg`}>
                <f.icon size={22} className="text-white" />
              </div>
              <h3 className="font-bold text-lg mb-2">{f.title}</h3>
              <p className="text-slate-400 text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="max-w-3xl mx-auto px-6 pb-24 text-center">
        <div className="glass-card p-10">
          <h2 className="text-3xl font-bold mb-4">Ready to get started?</h2>
          <p className="text-slate-400 mb-8">Create your free account in under 2 minutes. No credit card required.</p>
          <Link href="/register" className="btn-primary text-base px-8 py-4">
            Create Free Account
            <ChevronRight size={18} />
          </Link>
          <p className="text-xs text-slate-600 mt-4">By signing up, you agree to our Terms of Service and Privacy Policy.</p>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3"
        style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center gap-2">
          <span className="text-lg">🦷</span>
          <span className="font-semibold text-sm">GT Dental Clinic</span>
          <span className="text-slate-600 text-sm">© 2025</span>
        </div>
        <div className="flex gap-6 text-sm text-slate-600">
          <Link href="/clinic/login" className="hover:text-slate-400 transition-colors">Staff Login</Link>
        </div>
      </footer>
    </div>
  )
}
