import { NextResponse } from 'next/server'
import { bolehSemuaLokasi, lokasiDari, requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  addHppKomposisi,
  deleteHppKomposisi,
  setHppPrice,
  updateHppKomposisiQty,
} from '@/lib/hpp'

const ROLES = ['cso', 'branch_manager', 'branch_operation']

// POST /api/hpp { id_paket, hpp_components_id, qty } -> tambah komposisi
export async function POST(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const r = await addHppKomposisi(createAdminClient(), {
    id_paket: body?.id_paket,
    hpp_components_id: body?.hpp_components_id,
    qty: Number(body?.qty),
    jenis: body?.jenis,
    tipe: body?.tipe,
  })
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}

// PATCH /api/hpp { id_paket, hpp_components_id, qty } -> ubah qty
export async function PATCH(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const r = await updateHppKomposisiQty(createAdminClient(), {
    id: body?.id,
    id_paket: body?.id_paket,
    hpp_components_id: body?.hpp_components_id,
    qty: Number(body?.qty),
  })
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}

// DELETE /api/hpp { id_paket, hpp_components_id } -> hapus komposisi
export async function DELETE(req: Request) {
  const auth = await requireApiRole(ROLES)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const r = await deleteHppKomposisi(createAdminClient(), {
    id: body?.id,
    id_paket: body?.id_paket,
    hpp_components_id: body?.hpp_components_id,
  })
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}

// PUT /api/hpp { hpp_components_id, id_lokasi?, hpp_satuan, harga_jual?, berlaku_mulai }
// Set harga untuk lokasi sendiri; branch_operation boleh pilih lokasi via body.
export async function PUT(req: Request) {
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

  const r = await setHppPrice(createAdminClient(), {
    hpp_components_id: body?.hpp_components_id,
    jenis: body?.jenis,
    tipe: body?.tipe,
    id_lokasi: idLokasi,
    hpp_satuan: Number(body?.hpp_satuan),
    harga_jual: body?.harga_jual == null ? undefined : Number(body.harga_jual),
    berlaku_mulai: body?.berlaku_mulai,
    berlaku_sampai: body?.berlaku_sampai,
  })
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}
