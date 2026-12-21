import { NextResponse } from 'next/server'
import { lokasiDari, requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { hapusAddon, tambahAddon, ubahAddon, type AddonPatch } from '@/lib/addon'

const ROLES = ['cso', 'branch_manager']

// POST /api/addon { nama_produk, harga_jual, hpp, deskripsi? }
export async function POST(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const r = await tambahAddon(createAdminClient(), lokasiDari(auth, body), {
    nama_produk: String(body?.nama_produk ?? ''),
    harga_jual: Number(body?.harga_jual),
    hpp: Number(body?.hpp),
    deskripsi: body?.deskripsi == null ? null : String(body.deskripsi),
  })
  if (!r.ok) {
    return NextResponse.json(
      { error: r.error, ...(r.arsip_id ? { arsip_id: r.arsip_id, arsip_nama: r.arsip_nama } : {}) },
      { status: r.status },
    )
  }
  return NextResponse.json({ ok: true, id: r.id })
}

// PATCH /api/addon { id, nama_produk?, harga_jual?, hpp?, deskripsi?, is_active?, pulihkan? }
export async function PATCH(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const patch: AddonPatch = {}
  if (body?.nama_produk !== undefined) patch.nama_produk = String(body.nama_produk)
  if (body?.harga_jual !== undefined) patch.harga_jual = Number(body.harga_jual)
  if (body?.hpp !== undefined) patch.hpp = Number(body.hpp)
  if (body?.deskripsi !== undefined) patch.deskripsi = body.deskripsi == null ? null : String(body.deskripsi)
  if (body?.is_active !== undefined) patch.is_active = Boolean(body.is_active)
  if (body?.pulihkan) patch.pulihkan = true
  if (body?.arsipkan) patch.arsipkan = true

  const r = await ubahAddon(createAdminClient(), lokasiDari(auth, body), String(body?.id ?? ''), patch)
  if (!r.ok) {
    return NextResponse.json(
      { error: r.error, ...(r.arsip_id ? { arsip_id: r.arsip_id, arsip_nama: r.arsip_nama } : {}) },
      { status: r.status },
    )
  }
  return NextResponse.json({ ok: true })
}

// DELETE /api/addon { id } → hapus permanen master.
// Arsipkan (masih bisa dipulihkan) lewat PATCH { id, arsipkan: true }.
export async function DELETE(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const r = await hapusAddon(createAdminClient(), lokasiDari(auth, body), String(body?.id ?? ''))
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}
