import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET() {
  const auth = await requireApiRole(['inventory'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const admin = createAdminClient()
  const { count, error } = await admin
    .from('v_stock')
    .select('id_lokasi', { count: 'exact', head: true })
    .eq('id_lokasi', 'PUSAT')
    .eq('is_low', true)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ count: count ?? 0 })
}
