import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import PengeluaranClient, { type CoaOpt, type PengeluaranRow } from './pengeluaran-client'

export default async function PengeluaranPage() {
  const { role, idLokasi } = await requireRole(['finance', 'cso'])

  const admin = createAdminClient()
  const [{ data: rows, error }, { data: lokasi }, { data: coa }] = await Promise.all([
    admin
      .from('pengeluaran_operasional_cabang')
      .select('id_expense,id_lokasi,coa_id,amount,description,tanggal_pengeluaran,id_po,id_po_masak')
      .order('tanggal_pengeluaran', { ascending: false }),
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
    />
  )
}
