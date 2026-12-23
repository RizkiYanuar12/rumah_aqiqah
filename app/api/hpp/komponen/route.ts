import { NextResponse } from 'next/server'
import { bolehSemuaLokasi, lokasiDari, requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { arsipkanKomponenHarga, createKomponenHarga, hapusKomponenHarga } from '@/lib/hpp'

const ROLES = ['cso', 'branch_manager']

// POST /api/hpp/komponen { nama_komponen, kategori, id_lokasi?, jenis?, tipe?, porsi?, hpp_satuan, harga_jual, berlaku_mulai, berlaku_sampai? }
export async function POST(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const idLokasi = lokasiDari(auth, body)
  if (!idLokasi) {
    return NextResponse.json(
      { error: bolehSemuaLokasi(auth.role) ? 'Lokasi wajib dipilih' : 'Akun tidak punya lokasi' },
      { status: 400 },
    )
  }

  const r = await createKomponenHarga(createAdminClient(), {
    nama_komponen: body?.nama_komponen,
    kategori: body?.kategori,
    po_privilege: body?.po_privilege,
    id_lokasi: idLokasi,
    jenis: body?.jenis,
    tipe: body?.tipe,
    porsi: body?.porsi == null || body?.porsi === '' ? undefined : Number(body.porsi),
    hpp_satuan: Number(body?.hpp_satuan),
    harga_jual: Number(body?.harga_jual),
    berlaku_mulai: body?.berlaku_mulai,
    berlaku_sampai: body?.berlaku_sampai || null,
  })
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true, id: r.id })
}

// PATCH /api/hpp/komponen { id, arsipkan: true } -> arsipkan (is_active=false)
export async function PATCH(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  if (body?.arsipkan !== true) return NextResponse.json({ error: 'Aksi tidak valid' }, { status: 400 })
  const r = await arsipkanKomponenHarga(createAdminClient(), String(body?.id ?? ''))
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}

// DELETE /api/hpp/komponen { id } -> hapus permanen (fisik) komponen + harga turunannya.
export async function DELETE(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const r = await hapusKomponenHarga(createAdminClient(), String(body?.id ?? ''))
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}
