import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { waMeLink } from '@/lib/closing'

export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireApiRole(['inventory'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const { data, error } = await createAdminClient()
    .from('ekspedisi')
    .select('id,nama,no_hp')
    .eq('is_active', true)
    .order('nama')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ekspedisi: data ?? [] }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(req: Request) {
  const auth = await requireApiRole(['inventory'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const nama = String(body?.nama ?? '').trim()
  const noHp = String(body?.no_hp ?? '').trim()
  const digit = noHp.replace(/\D/g, '')
  if (!nama || nama.length > 100) return NextResponse.json({ error: 'Nama ekspedisi wajib diisi (maks. 100 karakter)' }, { status: 400 })
  if (!waMeLink(noHp) || digit.length < 8 || digit.length > 15) {
    return NextResponse.json({ error: 'Nomor WhatsApp tidak valid' }, { status: 400 })
  }

  const { data, error } = await createAdminClient()
    .from('ekspedisi')
    .insert({ nama, no_hp: digit })
    .select('id,nama,no_hp')
    .single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ekspedisi: data }, { status: 201 })
}
