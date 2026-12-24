import { NextResponse } from 'next/server'
import { lokasiDari, requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { hapusVendor, listVendorMaster, tambahVendor, ubahVendor } from '@/lib/vendor'

const ROLES = ['cso', 'branch_manager']

export async function GET() {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  try {
    const data = await listVendorMaster(createAdminClient(), auth.idLokasi)
    return NextResponse.json(data)
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function POST(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  const body = await req.json().catch(() => null)
  const r = await tambahVendor(createAdminClient(), lokasiDari(auth, body), {
    nama: String(body?.nama ?? ''),
    email: body?.email == null ? null : String(body.email),
    privileges: Array.isArray(body?.privileges) ? body.privileges : [],
  })
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true, id: r.id })
}

export async function PATCH(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  const body = await req.json().catch(() => null)
  const patch: { nama?: string; email?: string | null; privileges?: string[] } = {}
  if (body?.nama !== undefined) patch.nama = String(body.nama)
  if (body?.email !== undefined) patch.email = body.email == null ? null : String(body.email)
  if (body?.privileges !== undefined) {
    patch.privileges = Array.isArray(body.privileges) ? body.privileges : []
  }
  const r = await ubahVendor(
    createAdminClient(),
    lokasiDari(auth, body),
    Number(body?.id),
    patch,
  )
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  const body = await req.json().catch(() => null)
  const r = await hapusVendor(createAdminClient(), lokasiDari(auth, body), Number(body?.id))
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}
