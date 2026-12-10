import { requireRole } from '@/lib/auth/auth'
import { gabungBarisAddonLama } from '@/lib/laporan'
import { createAdminClient } from '@/lib/supabase/admin'
import LaporanBranch, {
  type BranchDetailRow,
  type CoaOpt,
  type ExpenseRow,
  type LokasiOpt,
  type PaketRow,
  type PembayaranKasRow,
} from './laporan-branch'

export default async function BranchOperationPage() {
  const { userId, role } = await requireRole(['branch_manager', 'branch_operation', 'finance'])

  const admin = createAdminClient()
  const [
    { data, error },
    { data: expenses },
    { data: lokasi },
    { data: usersData },
    { data: orderStatus },
    { data: paketLines },
    { data: coa },
    { data: kasMasuk },
  ] = await Promise.all([
    admin
      .from('v_branch_operasi_detail')
      .select('*')
      .order('tanggal_transaksi', { ascending: false }),
    admin
      .from('pengeluaran_operasional_cabang')
      .select('id_lokasi,coa_id,tanggal_pengeluaran,amount'),
    admin.from('lokasi').select('id_lokasi,nama').order('nama'),
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from('orders').select('id_pesanan,status,tanggal_transaksi,id_lokasi'),
    admin
      .from('order_lines')
      .select('order_id,nama_item,qty,harga_satuan')
      .eq('jenis_baris', 'PAKET'),
    admin.from('coa').select('id,kode_coa,nama_coa').order('kode_coa'),
    admin
      .from('pembayaran')
      .select('order_id,paid_at,created_at,total_bayar,jenis_transaksi,status_payment'),
  ])

  const users = new Map(
    (usersData?.users ?? []).map((u) => {
      const meta = u.user_metadata ?? {}
      return [
        u.id,
        {
          nama: meta.display_name ?? meta.full_name ?? meta.name ?? u.email ?? u.id.slice(0, 8),
          jabatan: meta.jabatan ?? meta.position ?? null,
        },
      ]
    }),
  )

  const rows = gabungBarisAddonLama(
    ((data ?? []) as BranchDetailRow[]).map((r) => ({
      ...r,
      closer_nama: r.closer_id ? (users.get(r.closer_id)?.nama ?? null) : null,
      closer_jabatan: r.closer_id ? (users.get(r.closer_id)?.jabatan ?? null) : null,
    })),
  )

  const statusMap = Object.fromEntries(
    ((orderStatus ?? []) as { id_pesanan: number; status: string }[]).map((o) => [o.id_pesanan, o.status]),
  )

  const orderInfo = new Map(
    (
      (orderStatus ?? []) as {
        id_pesanan: number
        status: string
        tanggal_transaksi: string | null
        id_lokasi: string | null
      }[]
    ).map((o) => [o.id_pesanan, o]),
  )

  const lokasiOrder = Object.fromEntries(
    ((orderStatus ?? []) as { id_pesanan: number; id_lokasi: string | null }[]).map((o) => [
      o.id_pesanan,
      o.id_lokasi,
    ]),
  ) as Record<string, string | null>

  const paketRows: PaketRow[] = (
    (paketLines ?? []) as {
      order_id: number
      nama_item: string | null
      qty: number | string | null
      harga_satuan: number | string | null
    }[]
  ).flatMap((l) => {
    const o = orderInfo.get(l.order_id)
    if (!o?.id_lokasi || o.status === 'BATAL') return []
    return [
      {
        nama_item: l.nama_item ?? '',
        qty: l.qty,
        harga_satuan: l.harga_satuan,
        id_lokasi: o.id_lokasi,
        tanggal_transaksi: o.tanggal_transaksi,
      },
    ]
  })

  return (
    <LaporanBranch
      initialRows={rows}
      expenses={(expenses ?? []) as ExpenseRow[]}
      lokasi={(lokasi ?? []) as LokasiOpt[]}
      error={error?.message ?? null}
      namaUser={users.get(userId)?.nama ?? 'Pengguna'}
      role={role}
      statusMap={statusMap}
      paketRows={paketRows}
      coa={(coa ?? []) as CoaOpt[]}
      kasMasuk={(kasMasuk ?? []) as PembayaranKasRow[]}
      lokasiOrder={lokasiOrder}
    />
  )
}
