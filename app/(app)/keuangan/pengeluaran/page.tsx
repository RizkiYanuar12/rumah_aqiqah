import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import PengeluaranClient, { type CoaOpt, type PengeluaranRow } from './pengeluaran-client'

export default async function PengeluaranPage() {
  const { role, idLokasi, userId } = await requireRole(['finance', 'cso', 'branch_manager'])

  const admin = createAdminClient()
  const baseSelect =
    'id_expense,id_lokasi,coa_id,amount,description,tanggal_pengeluaran,created_by,id_po,id_po_masak,id_po_fotografer,id_po_dekorasi'
  const syncSelect = `${baseSelect},jurnal_sync_status,jurnal_sync_error,jurnal_id,jurnal_synced_at,updated_at`
  let rows: unknown[] | null = null
  let error: { message: string } | null = null
  const qSync = await admin
    .from('pengeluaran_operasional_cabang')
    .select(syncSelect)
    .order('tanggal_pengeluaran', { ascending: false })
  if (qSync.error) {
    const qBase = await admin
      .from('pengeluaran_operasional_cabang')
      .select(baseSelect)
      .order('tanggal_pengeluaran', { ascending: false })
    rows = qBase.data
    error = qBase.error
  } else {
    rows = qSync.data
  }
  const [{ data: lokasi }, { data: coa }] = await Promise.all([
    admin.from('lokasi').select('id_lokasi,nama').order('nama'),
    admin.from('coa').select('id,kode_coa,nama_coa').order('kode_coa'),
  ])

  return (
    <PengeluaranClient
      rows={(rows ?? []) as PengeluaranRow[]}
      lokasi={(lokasi ?? []) as { id_lokasi: string; nama: string }[]}
      coa={(coa ?? []) as CoaOpt[]}
      error={error?.message ?? null}
      role={role}
      lokasiSesi={idLokasi}
      userId={userId}
    />
  )
}
