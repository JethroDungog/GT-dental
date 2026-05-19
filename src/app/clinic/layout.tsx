import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ClinicSidebar from '@/components/clinic/ClinicSidebar'

export default async function ClinicLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/clinic/login')

  const role = user.user_metadata?.role
  if (!['ADMIN', 'DENTIST', 'RECEPTIONIST', 'ASSISTANT'].includes(role)) {
    redirect('/clinic/login')
  }

  const { data: staff } = await supabase
    .from('staff')
    .select('name, role, email')
    .eq('auth_user_id', user.id)
    .single()

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--surface-0)' }}>
      <ClinicSidebar staff={staff} userRole={role} />
      <main className="flex-1 overflow-auto p-6 lg:p-8">
        {children}
      </main>
    </div>
  )
}
