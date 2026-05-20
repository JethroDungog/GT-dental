import { createClient, createAdminClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/dashboard'

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error && data.user) {
      const email = data.user.email
      
      // Auto-promote Jethro's Google account to Staff Admin
      if (email === 'jethrodungog12@gmail.com' || email === 'dungogjethro@gmail.com') {
        try {
          const adminSupabase = await createAdminClient()
          
          // 1. Update auth user metadata
          await adminSupabase.auth.admin.updateUserById(data.user.id, {
            user_metadata: { ...data.user.user_metadata, role: 'ADMIN' }
          })
          
          // 2. Link staff table
          await adminSupabase
            .from('staff')
            .upsert({
              auth_user_id: data.user.id,
              name: data.user.user_metadata?.full_name || 'Jethro Dungog',
              email: email,
              role: 'ADMIN',
              is_active: true
            }, { onConflict: 'email' })
        } catch (err) {
          console.warn('Auto-promote failed (likely due to dummy service role key in development):', err)
        }
      }

      // Fetch staff record directly to check if they are staff (bypassing JWT metadata caching issues)
      const { data: staff } = await supabase
        .from('staff')
        .select('role')
        .eq('auth_user_id', data.user.id)
        .single()

      let role = staff?.role || data.user.user_metadata?.role

      if (email === 'jethrodungog12@gmail.com' || email === 'dungogjethro@gmail.com') {
        role = 'ADMIN'
      }

      // Redirect based on role
      if (role && ['ADMIN', 'DENTIST', 'RECEPTIONIST', 'ASSISTANT'].includes(role)) {
        return NextResponse.redirect(`${origin}/clinic/dashboard`)
      }

      // If they are not staff, they are a customer
      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_failed`)
}
