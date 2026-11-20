import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import DaftarDashboard from './daftar-dashboard'

export default async function DashboardInventoryPage() {
  const { userId } = await requireRole(['inventory'])

  const admin = createAdminClient()
  const { data: authUser } = await admin.auth.admin.getUserById(userId)
  const meta = authUser?.user?.user_metadata ?? {}
  const namaUser =
    meta.display_name ?? meta.full_name ?? meta.name ?? authUser?.user?.email ?? userId.slice(0, 8)

  const [{ data: stok }, { data: pengajuan }, { data: mutasi }, { data: lokasi }, { data: master }] =
    await Promise.all([
      admin
        .from('v_stock')
        .select('sku,nama_barang,kategori,satuan,stock,min_stock,is_low')
        .eq('id_lokasi', 'PUSAT')
        .order('nama_barang'),
      admin
        .from('pengajuan')
        .select('batch_id,id_lokasi,status,created_at,sku,qty,nama_barang')
        .neq('status', 'DIBATALKAN')
        .order('created_at', { ascending: false })
        .limit(100),
      admin
        .from('mutasi_stock')
        .select('sku,jenis,jumlah,created_at,id_lokasi_tujuan,tujuan:id_lokasi_tujuan(nama)')
        .eq('id_lokasi', 'PUSAT')
        .order('created_at', { ascending: false })
        .limit(10),
      admin.from('lokasi').select('id_lokasi,nama'),
      admin.from('inventory').select('sku,nama_barang'),
    ])

  const namaLokasi = new Map(
    ((lokasi ?? []) as { id_lokasi: string; nama: string }[]).map((l) => [l.id_lokasi, l.nama]),
  )
  const namaBarang = new Map(
    ((master ?? []) as { sku: string; nama_barang: string }[]).map((m) => [m.sku, m.nama_barang]),
  )

  return (
    <DaftarDashboard
      namaUser={namaUser}
      stok={(stok ?? []) as never}
      pengajuan={((pengajuan ?? []) as { id_lokasi: string }[]).map((r) => ({
        ...r,
        nama_lokasi: namaLokasi.get(r.id_lokasi) ?? r.id_lokasi,
      })) as never}
      mutasi={((mutasi ?? []) as { sku: string }[]).map((m) => ({
        ...m,
        nama_barang: namaBarang.get(m.sku) ?? m.sku,
      })) as never}
    />
  )
}
