import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/dashboard'

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error && data.user) {
      const role = data.user.user_metadata?.role

      // If Google user has no customer profile yet, redirect to complete registration
      if (!role || role === 'CUSTOMER') {
        // Check if profile exists
        const { data: profile } = await supabase
          .from('customer_profiles')
          .select('id')
          .eq('id', data.user.id)
          .single()

        if (!profile) {
          return NextResponse.redirect(`${origin}/register/complete`)
        }
      }

      // Redirect based on role
      if (role && ['ADMIN', 'DENTIST', 'RECEPTIONIST', 'ASSISTANT'].includes(role)) {
        return NextResponse.redirect(`${origin}/clinic/dashboard`)
      }

      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_failed`)
}
