import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import DaftarCabangStock from './daftar-cabang-stock'

export default async function StockCabangPage() {
  await requireRole(['inventory'])

  const admin = createAdminClient()
  const [{ data: rows }, { data: daftarLokasi }] = await Promise.all([
    admin
      .from('v_stok_tersedia')
      .select('id_lokasi,sku,nama_barang,kategori,satuan,stock,hold_qty,stock_tersedia,min_stock,hpp_average,is_low')
      .neq('id_lokasi', 'PUSAT')
      .order('id_lokasi')
      .order('nama_barang')
      .limit(500),
    admin.from('lokasi').select('id_lokasi,nama'),
  ])

  const lokasiNama: Record<string, string> = {}
  for (const l of (daftarLokasi ?? []) as { id_lokasi: string; nama: string | null }[]) {
    lokasiNama[l.id_lokasi] = l.nama ?? l.id_lokasi
  }

  return <DaftarCabangStock initialRows={(rows ?? []) as never} lokasiNama={lokasiNama} />
}
