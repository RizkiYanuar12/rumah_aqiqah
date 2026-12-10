import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { kickSyncPengeluaran } from '@/lib/jurnal/pengeluaran-sync'

export async function POST(req: Request) {
  const auth = await requireApiRole(['finance', 'cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const body = await req.json().catch(() => null)
  const id = typeof body?.id === 'string' ? body.id : ''
  if (!id) return NextResponse.json({ error: 'ID tidak valid' }, { status: 400 })

  const admin = createAdminClient()
  const { data: row, error } = await admin
    .from('pengeluaran_operasional_cabang')
    .select('id_expense,created_by,id_po,id_po_masak,id_po_fotografer,id_po_dekorasi,jurnal_sync_status')
    .eq('id_expense', id)
    .maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!row) return NextResponse.json({ error: 'Tidak ditemukan' }, { status: 404 })
  if (row.id_po || row.id_po_masak || row.id_po_fotografer || row.id_po_dekorasi) {
    return NextResponse.json({ error: 'Pengeluaran PO tidak disync dari sini' }, { status: 400 })
  }
  if (auth.role !== 'finance' && row.created_by !== auth.userId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  if (row.jurnal_sync_status === 'SYNCED') {
    return NextResponse.json({ error: 'Sudah tersinkron' }, { status: 400 })
  }

  kickSyncPengeluaran(id)
  return NextResponse.json({ ok: true })
}
