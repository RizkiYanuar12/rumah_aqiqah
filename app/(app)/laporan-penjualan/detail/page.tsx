import { requireRole } from '@/lib/auth/auth'
import { gabungBarisAddonLama, type BranchDetailRow, type LokasiOpt } from '@/lib/laporan'
import { createAdminClient } from '@/lib/supabase/admin'
import DaftarPenjualan from './daftar-penjualan'

export default async function DetailPenjualanPage() {
  const { role } = await requireRole(['branch_manager', 'branch_operation', 'finance'])

  const admin = createAdminClient()
  const [{ data, error }, { data: lokasi }, { data: orderStatus }] = await Promise.all([
    admin
      .from('v_branch_operasi_detail')
      .select('*')
      .order('tanggal_transaksi', { ascending: false }),
    admin.from('lokasi').select('id_lokasi,nama').order('nama'),
    admin.from('orders').select('id_pesanan,status'),
  ])

  const rows = gabungBarisAddonLama((data ?? []) as BranchDetailRow[])
  const statusMap = Object.fromEntries(
    ((orderStatus ?? []) as { id_pesanan: number; status: string }[]).map((o) => [
      o.id_pesanan,
      o.status,
    ]),
  )

  return (
    <DaftarPenjualan
      initialRows={rows}
      lokasi={(lokasi ?? []) as LokasiOpt[]}
      statusMap={statusMap}
      role={role}
      error={error?.message ?? null}
    />
  )
}
