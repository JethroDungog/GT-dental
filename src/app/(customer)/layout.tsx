import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import CustomerNav from '@/components/customer/CustomerNav'

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('customer_profiles')
    .select('full_name, phone, email, patient_id')
    .eq('id', user.id)
    .single()

  if (!profile) {
    redirect('/register/complete')
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--surface-0)' }}>
      <CustomerNav user={user} profile={profile} />
      <main className="max-w-5xl mx-auto px-4 py-8">
        {children}
      </main>
    </div>
  )
}
