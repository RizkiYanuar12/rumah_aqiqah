import { NextResponse, type NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

// Menerima tautan email Supabase: ?code= (PKCE) atau ?token_hash=&type= (lintas perangkat),
// menukarnya menjadi sesi recovery, lalu mengarahkan ke halaman reset.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const origin = request.nextUrl.origin
  const code = searchParams.get('code')
  const token_hash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null

  const supabase = await createClient()
  let sukses = false
  if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash })
    sukses = !error
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    sukses = !error
  }

  return NextResponse.redirect(`${origin}${sukses ? '/reset-password' : '/lupa-password?error=link'}`)
}
