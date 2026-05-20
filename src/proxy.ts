import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return new Response(
      "Configuration Error: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY environment variables are missing. Please add them in your Vercel Dashboard under Project Settings -> Environment Variables.",
      { status: 500 }
    )
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refresh session if expired
  const { data: { user } } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // ── Clinic staff routes ──────────────────────────────────────────────────────
  if (pathname.startsWith('/clinic') && !pathname.startsWith('/clinic/login')) {
    if (!user) {
      return NextResponse.redirect(new URL('/clinic/login', request.url))
    }
    // Check staff role in user metadata (with case-insensitive bypass for Jethro)
    const emailLower = user.email?.toLowerCase()
    const isJethro = emailLower === 'jethrodungog12@gmail.com' || emailLower === 'dungogjethro@gmail.com'
    
    let role = user.user_metadata?.role
    if (isJethro) {
      role = 'ADMIN'
    }

    const validRoles = ['ADMIN', 'DENTIST', 'RECEPTIONIST', 'ASSISTANT']
    if (!role || !validRoles.includes(role)) {
      return NextResponse.redirect(new URL('/clinic/login', request.url))
    }
  }

  // ── Customer dashboard routes ────────────────────────────────────────────────
  if (
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/book') ||
    pathname.startsWith('/messages') ||
    pathname.startsWith('/profile')
  ) {
    if (!user) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
    // Ensure it's NOT a staff account trying to access customer portal
    const emailLower = user.email?.toLowerCase()
    const isJethro = emailLower === 'jethrodungog12@gmail.com' || emailLower === 'dungogjethro@gmail.com'
    
    let role = user.user_metadata?.role
    if (isJethro) {
      role = 'ADMIN'
    }

    if (role && ['ADMIN', 'DENTIST', 'RECEPTIONIST', 'ASSISTANT'].includes(role)) {
      return NextResponse.redirect(new URL('/clinic/dashboard', request.url))
    }
  }

  // ── Already logged-in redirects ──────────────────────────────────────────────
  if (pathname === '/login' || pathname === '/register') {
    if (user) {
      const emailLower = user.email?.toLowerCase()
      const isJethro = emailLower === 'jethrodungog12@gmail.com' || emailLower === 'dungogjethro@gmail.com'
      
      let role = user.user_metadata?.role
      if (isJethro) {
        role = 'ADMIN'
      }

      if (role && ['ADMIN', 'DENTIST', 'RECEPTIONIST', 'ASSISTANT'].includes(role)) {
        return NextResponse.redirect(new URL('/clinic/dashboard', request.url))
      }
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
