import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { kickSyncPengeluaran } from '@/lib/jurnal/pengeluaran-sync'

type Auth = { userId: string; role: string; idLokasi?: string }

function lokasiTulis(auth: Auth, body: Record<string, unknown> | null) {
  if (auth.role === 'finance') {
    return typeof body?.id_lokasi === 'string' ? body.id_lokasi.trim() : ''
  }
  return auth.idLokasi ?? ''
}

function bad(msg: string, status = 400) {
  return NextResponse.json({ error: msg }, { status })
}

async function loadRow(admin: ReturnType<typeof createAdminClient>, id: string) {
  return admin
    .from('pengeluaran_operasional_cabang')
    .select('id_expense,id_lokasi,coa_id,amount,description,tanggal_pengeluaran,created_by,id_po,id_po_masak,id_po_fotografer,id_po_dekorasi,jurnal_sync_status,jurnal_id')
    .eq('id_expense', id)
    .maybeSingle()
}

function bolehKelolaManual(auth: Auth, row: { created_by?: string | null }) {
  if (auth.role === 'finance') return true
  return row.created_by === auth.userId
}

function missingSyncColumn(msg?: string) {
  return Boolean(msg && /jurnal_sync_|updated_by|updated_at/.test(msg))
}

export async function POST(req: Request) {
  const auth = await requireApiRole(['finance', 'cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const id_lokasi = lokasiTulis(auth, body)
  const coa_id = typeof body?.coa_id === 'string' ? body.coa_id.trim() : ''
  const description = typeof body?.description === 'string' ? body.description.trim().slice(0, 200) : ''
  const amount = Number(body?.amount)
  const tanggal =
    typeof body?.tanggal_pengeluaran === 'string' ? body.tanggal_pengeluaran.slice(0, 10) : ''

  if (!id_lokasi) return bad('Pilih cabang')
  if (!coa_id) return bad('Pilih COA')
  if (!description) return bad('Isi keterangan')
  if (!Number.isFinite(amount) || amount <= 0) return bad('Nominal harus lebih dari 0')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return bad('Tanggal tidak valid')

  const admin = createAdminClient()
  const [{ data: lok }, { data: coa }] = await Promise.all([
    admin.from('lokasi').select('id_lokasi').eq('id_lokasi', id_lokasi).maybeSingle(),
    admin.from('coa').select('id').eq('id', coa_id).maybeSingle(),
  ])
  if (!lok) return bad('Cabang tidak ditemukan')
  if (!coa) return bad('COA tidak ditemukan')

  const base = { id_lokasi, coa_id, amount, description, tanggal_pengeluaran: tanggal, created_by: auth.userId }
  let ins = await admin.from('pengeluaran_operasional_cabang').insert({ ...base, jurnal_sync_status: 'PENDING' }).select('id_expense').single()
  if (ins.error && missingSyncColumn(ins.error.message)) {
    ins = await admin.from('pengeluaran_operasional_cabang').insert(base).select('id_expense').single()
  }
  if (ins.error) return bad(ins.error.message, 500)

  kickSyncPengeluaran(ins.data.id_expense as string)
  return NextResponse.json({ ok: true, id: ins.data.id_expense })
}

export async function PATCH(req: Request) {
  const auth = await requireApiRole(['finance', 'cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const id = typeof body?.id === 'string' ? body.id : ''
  if (!id) return bad('ID pengeluaran tidak valid')

  const id_lokasi = lokasiTulis(auth, body)
  const coa_id = typeof body?.coa_id === 'string' ? body.coa_id.trim() : ''
  const description = typeof body?.description === 'string' ? body.description.trim().slice(0, 200) : ''
  const amount = Number(body?.amount)
  const tanggal =
    typeof body?.tanggal_pengeluaran === 'string' ? body.tanggal_pengeluaran.slice(0, 10) : ''

  if (!id_lokasi) return bad('Pilih cabang')
  if (!coa_id) return bad('Pilih COA')
  if (!description) return bad('Isi keterangan')
  if (!Number.isFinite(amount) || amount <= 0) return bad('Nominal harus lebih dari 0')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return bad('Tanggal tidak valid')

  const admin = createAdminClient()
  const { data: row, error: eGet } = await loadRow(admin, id)
  if (eGet && !missingSyncColumn(eGet.message)) return bad(eGet.message, 500)
  const row2 = row ?? (await admin.from('pengeluaran_operasional_cabang').select('id_expense,id_lokasi,coa_id,amount,description,tanggal_pengeluaran,created_by,id_po,id_po_masak,id_po_fotografer,id_po_dekorasi').eq('id_expense', id).maybeSingle()).data
  if (!row2) return bad('Pengeluaran tidak ditemukan', 404)
  if (row2.id_po || row2.id_po_masak || row2.id_po_fotografer || row2.id_po_dekorasi) {
    return bad('Pengeluaran dari PO hanya bisa diubah lewat halaman PO')
  }
  if (!bolehKelolaManual(auth, row2)) return bad('Tidak punya akses ke pengeluaran ini', 403)
  if ((row2 as { jurnal_sync_status?: string }).jurnal_sync_status === 'SYNCED') {
    return bad('Pengeluaran yang sudah tersinkron ke Jurnal.id tidak bisa diedit. Buat koreksi/reversal.', 409)
  }

  const [{ data: lok }, { data: coa }] = await Promise.all([
    admin.from('lokasi').select('id_lokasi').eq('id_lokasi', id_lokasi).maybeSingle(),
    admin.from('coa').select('id').eq('id', coa_id).maybeSingle(),
  ])
  if (!lok) return bad('Cabang tidak ditemukan')
  if (!coa) return bad('COA tidak ditemukan')

  const base = { id_lokasi, coa_id, amount, description, tanggal_pengeluaran: tanggal }
  let upd = await admin
    .from('pengeluaran_operasional_cabang')
    .update({ ...base, updated_by: auth.userId, updated_at: new Date().toISOString(), jurnal_sync_status: 'PENDING', jurnal_sync_error: null, jurnal_id: null, jurnal_synced_at: null })
    .eq('id_expense', id)
  if (upd.error && missingSyncColumn(upd.error.message)) {
    upd = await admin.from('pengeluaran_operasional_cabang').update(base).eq('id_expense', id)
  }
  if (upd.error) return bad(upd.error.message, 500)

  kickSyncPengeluaran(id)
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: Request) {
  const auth = await requireApiRole(['finance', 'cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const id = typeof body?.id === 'string' ? body.id : ''
  if (!id) return bad('ID pengeluaran tidak valid')

  const admin = createAdminClient()
  const { data: row, error: eGet } = await loadRow(admin, id)
  const row2 = row ?? (eGet && missingSyncColumn(eGet.message) ? (await admin.from('pengeluaran_operasional_cabang').select('id_expense,id_lokasi,coa_id,amount,description,tanggal_pengeluaran,created_by,id_po,id_po_masak,id_po_fotografer,id_po_dekorasi').eq('id_expense', id).maybeSingle()).data : null)
  if (eGet && !row2) return bad(eGet.message, 500)
  if (!row2) return bad('Pengeluaran tidak ditemukan', 404)
  if (row2.id_po || row2.id_po_masak || row2.id_po_fotografer || row2.id_po_dekorasi) {
    return bad('Pengeluaran dari PO hanya bisa diubah lewat halaman PO')
  }
  if (!bolehKelolaManual(auth, row2)) return bad('Tidak punya akses ke pengeluaran ini', 403)
  if ((row2 as { jurnal_sync_status?: string }).jurnal_sync_status === 'SYNCED') {
    return bad('Pengeluaran yang sudah tersinkron ke Jurnal.id tidak bisa dihapus. Buat reversal.', 409)
  }

  const { error } = await admin.from('pengeluaran_operasional_cabang').delete().eq('id_expense', id)
  if (error) return bad(error.message, 500)
  return NextResponse.json({ ok: true })
}
