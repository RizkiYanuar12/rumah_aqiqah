import { NextResponse } from 'next/server'
import { requireApiRole, lokasiDari } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { hapusPaket, setPaketAktif, tambahPaket } from '@/lib/resep'

// POST /api/resep/paket { nama_paket, harga, tipe?, anak?, jenis?, porsi?, jumlah_hewan?, resep?: [{sku}] }
export async function POST(req: Request) {
  const auth = await requireApiRole(['cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const porsi = body?.porsi === '' || body?.porsi == null ? null : Number(body.porsi)
  const jumlahHewan =
    body?.jumlah_hewan === '' || body?.jumlah_hewan == null ? null : Number(body.jumlah_hewan)
  const hpp = body?.hpp === '' || body?.hpp == null ? null : Number(body.hpp)
  const resep = Array.isArray(body?.resep)
    ? body.resep.map((r: { sku?: unknown }) => ({
        sku: String(r?.sku ?? ''),
      }))
    : []
  const r = await tambahPaket(createAdminClient(), {
    nama_paket: body?.nama_paket,
    harga: Number(body?.harga),
    tipe: body?.tipe,
    anak: body?.anak,
    jenis: body?.jenis,
    porsi,
    jumlah_hewan: jumlahHewan,
    hpp,
    resep,
  }, lokasiDari(auth, body))
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true, id: r.id })
}

// PATCH /api/resep/paket { id, aktif }
export async function PATCH(req: Request) {
  const auth = await requireApiRole(['cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const r = await setPaketAktif(createAdminClient(), String(body?.id ?? ''), body?.aktif)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}

// DELETE /api/resep/paket { id }
export async function DELETE(req: Request) {
  const auth = await requireApiRole(['cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const r = await hapusPaket(createAdminClient(), String(body?.id ?? ''))
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}
