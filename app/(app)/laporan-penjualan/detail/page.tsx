import { redirect } from 'next/navigation'
import { requireRole } from '@/lib/auth/auth'
import { gabungBarisAddonLama, type BranchDetailRow, type LokasiOpt } from '@/lib/laporan'
import { createAdminClient } from '@/lib/supabase/admin'
import DaftarPenjualan from './daftar-penjualan'

export default async function DetailPenjualanPage() {
  const { role, idLokasi } = await requireRole(['branch_manager', 'branch_operation', 'finance'])
  if (role === 'branch_manager' && !idLokasi) redirect('/forbidden')
  const scopeLokasi = role === 'branch_manager' ? idLokasi : undefined

  const admin = createAdminClient()
  const detailQ = admin.from('v_branch_operasi_detail').select('*')
  const lokasiQ = admin.from('lokasi').select('id_lokasi,nama')
  const orderQ = admin.from('orders').select('id_pesanan,status')
  if (scopeLokasi) {
    detailQ.eq('id_lokasi', scopeLokasi)
    lokasiQ.eq('id_lokasi', scopeLokasi)
    orderQ.eq('id_lokasi', scopeLokasi)
  }
  const [{ data, error }, { data: lokasi }, { data: orderStatus }] = await Promise.all([
    detailQ.order('tanggal_transaksi', { ascending: false }),
    lokasiQ.order('nama'),
    orderQ,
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
      lokasiTerikat={scopeLokasi}
      error={error?.message ?? null}
    />
  )
}
