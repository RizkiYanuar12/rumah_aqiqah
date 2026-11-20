import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'

// Pengeluaran operasional manual (finance & cso). Baris hasil PO hewan tidak boleh
// dihapus dari sini karena terikat dokumen PO (id_po) — kelola lewat halaman PO.
export async function POST(req: Request) {
  const auth = await requireApiRole(['finance', 'cso'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const id_lokasi = typeof body?.id_lokasi === 'string' ? body.id_lokasi.trim() : ''
  const coa_id = typeof body?.coa_id === 'string' ? body.coa_id.trim() : ''
  const description = typeof body?.description === 'string' ? body.description.trim().slice(0, 200) : ''
  const amount = Number(body?.amount)
  const tanggal =
    typeof body?.tanggal_pengeluaran === 'string' ? body.tanggal_pengeluaran.slice(0, 10) : ''

  if (!id_lokasi) return NextResponse.json({ error: 'Pilih cabang' }, { status: 400 })
  if (!coa_id) return NextResponse.json({ error: 'Pilih COA' }, { status: 400 })
  if (!description) return NextResponse.json({ error: 'Isi keterangan' }, { status: 400 })
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: 'Nominal harus lebih dari 0' }, { status: 400 })
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
    return NextResponse.json({ error: 'Tanggal tidak valid' }, { status: 400 })
  }

  const admin = createAdminClient()
  const [{ data: lok }, { data: coa }] = await Promise.all([
    admin.from('lokasi').select('id_lokasi').eq('id_lokasi', id_lokasi).maybeSingle(),
    admin.from('coa').select('id').eq('id', coa_id).maybeSingle(),
  ])
  if (!lok) return NextResponse.json({ error: 'Cabang tidak ditemukan' }, { status: 400 })
  if (!coa) return NextResponse.json({ error: 'COA tidak ditemukan' }, { status: 400 })

  const { error } = await admin.from('pengeluaran_operasional_cabang').insert({
    id_lokasi,
    coa_id,
    amount,
    description,
    tanggal_pengeluaran: tanggal,
    created_by: auth.userId,
  })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: Request) {
  const auth = await requireApiRole(['finance', 'cso'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const id = typeof body?.id === 'string' ? body.id : ''
  if (!id) return NextResponse.json({ error: 'ID pengeluaran tidak valid' }, { status: 400 })

  const admin = createAdminClient()
  const { data: row, error: eGet } = await admin
    .from('pengeluaran_operasional_cabang')
    .select('id_expense,id_lokasi,id_po,id_po_masak')
    .eq('id_expense', id)
    .maybeSingle()
  if (eGet) return NextResponse.json({ error: eGet.message }, { status: 500 })
  if (!row) return NextResponse.json({ error: 'Pengeluaran tidak ditemukan' }, { status: 404 })
  if (row.id_po || row.id_po_masak) {
    return NextResponse.json(
      { error: 'Pengeluaran dari PO hanya bisa diubah lewat halaman PO' },
      { status: 400 },
    )
  }

  const { error } = await admin.from('pengeluaran_operasional_cabang').delete().eq('id_expense', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
