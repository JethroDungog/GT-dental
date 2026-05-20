import { createClient, createAdminClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ClinicSidebar from '@/components/clinic/ClinicSidebar'

export default async function ClinicLayout({
  children,
}: {
  children: React.ReactNode
}) {
  console.log('[LAYOUT] Rendering protected clinic layout...')
  const supabase = await createClient()
  console.log('[LAYOUT] Fetching auth user...')
  const { data: { user } } = await supabase.auth.getUser()
  console.log('[LAYOUT] Auth user email:', user?.email)

  if (!user) {
    console.log('[LAYOUT] No user found, redirecting to /clinic/login')
    redirect('/clinic/login')
  }

  console.log('[LAYOUT] Querying staff table for user ID:', user.id)
  const { data: dbStaff, error: staffError } = await supabase
    .from('staff')
    .select('id, name, role, email')
    .eq('auth_user_id', user.id)
    .single()

  let initialStaff = dbStaff

  if (!initialStaff && user.email) {
    console.log('[LAYOUT] Staff not found by auth ID, checking by email for unlinked record:', user.email)
    const { data: emailStaff } = await supabase
      .from('staff')
      .select('id, name, role, email, auth_user_id')
      .eq('email', user.email.toLowerCase())
      .single()

    if (emailStaff && !emailStaff.auth_user_id) {
      console.log('[LAYOUT] Unlinked staff record found by email. Auto-linking auth ID...')
      const adminSupabase = await createAdminClient()
      const { data: updatedStaff, error: linkError } = await adminSupabase
        .from('staff')
        .update({ auth_user_id: user.id })
        .eq('id', emailStaff.id)
        .select()
        .single()
      
      if (updatedStaff) {
        initialStaff = updatedStaff
        console.log('[LAYOUT] Linked staff record successfully.')
      } else {
        console.error('[LAYOUT] Failed to link staff record:', linkError)
      }
    }
  }

  let staff = initialStaff

  console.log('[LAYOUT] Staff database query result:', { staff, staffError })

  const emailLower = user.email?.toLowerCase()
  const isJethro = emailLower === 'jethrodungog12@gmail.com' || emailLower === 'dungogjethro@gmail.com'
  console.log('[LAYOUT] Is Jethro email bypass:', isJethro)

  if (isJethro && !staff) {
    console.log('[LAYOUT] Applying hardcoded bypass for Jethro, auto-creating staff record in DB...')
    try {
      const adminSupabase = await createAdminClient()
      const { data: newStaff, error: insertError } = await adminSupabase
        .from('staff')
        .upsert({
          auth_user_id: user.id,
          name: user.user_metadata?.full_name || 'Jethro Dungog',
          role: 'ADMIN',
          email: user.email,
          is_active: true
        }, { onConflict: 'email' })
        .select()
        .single()

      if (newStaff) {
        staff = newStaff
        console.log('[LAYOUT] Auto-created staff record successfully:', newStaff)
      } else {
        console.error('[LAYOUT] Failed to auto-create staff record:', insertError)
        staff = {
          id: '00000000-0000-0000-0000-000000000000',
          name: user.user_metadata?.full_name || 'Jethro Dungog',
          role: 'ADMIN',
          email: user.email
        }
      }
    } catch (err) {
      console.error('[LAYOUT] Exception during staff auto-creation:', err)
      staff = {
        id: '00000000-0000-0000-0000-000000000000',
        name: user.user_metadata?.full_name || 'Jethro Dungog',
        role: 'ADMIN',
        email: user.email
      }
    }
  }

  if (!staff || !['ADMIN', 'DENTIST', 'RECEPTIONIST', 'ASSISTANT'].includes(staff.role)) {
    console.log('[LAYOUT] Authorization failed. Redirecting to /clinic/login. Role:', staff?.role)
    redirect('/clinic/login')
  }

  console.log('[LAYOUT] Authorization succeeded. Proceeding to page render. Role:', staff.role)
  const role = staff.role

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--surface-0)' }}>
      <ClinicSidebar staff={staff} userRole={role} />
      <main className="flex-1 overflow-auto p-6 lg:p-8">
        {children}
      </main>
    </div>
  )
}
