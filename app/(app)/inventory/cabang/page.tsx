import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import DaftarInventory from './daftar-inventory'

export default async function InventoryCabangPage() {
  const { idLokasi } = await requireRole(['cso', 'branch_manager'])
  if (!idLokasi) {
    return (
      <div className="mx-auto w-full max-w-[1600px]">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">Inventory</p>
        <h1 className="mt-1 font-heading text-4xl font-semibold tracking-[-0.03em] text-maroon">Inventory Cabang</h1>
        <span aria-hidden className="mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-brand to-emas" />
        <p className="mt-3 text-sm text-red-700">Akun belum punya lokasi.</p>
      </div>
    )
  }

  const admin = createAdminClient()
  const [{ data }, { data: daftarLokasi }, { data: masterRows }] = await Promise.all([
    admin
      .from('v_stock')
      .select('sku,nama_barang,kategori,satuan,stock,min_stock,hpp_average,is_low')
      .eq('id_lokasi', idLokasi)
      .order('nama_barang'),
    admin.from('lokasi').select('id_lokasi,nama'),
    admin.from('inventory').select('sku,nama_barang,satuan,kategori,basis'),
  ])
  const master = (masterRows ?? []) as {
    sku: string
    nama_barang: string | null
    satuan: string | null
    kategori: string | null
    basis: string | null
  }[]
  const basisMap = new Map(master.map((r) => [r.sku, r.basis ?? 'PORSI']))
  const items = ((data ?? []) as { sku: string }[]).map((r) => ({ ...r, basis: basisMap.get(r.sku) ?? 'PORSI' }))
  const stokSkus = new Set(items.map((r) => r.sku))
  const barangBaru = master
    .filter((r) => !stokSkus.has(r.sku))
    .sort((a, b) => b.sku.localeCompare(a.sku))
    .slice(0, 50)
    .map((r) => ({ sku: r.sku, nama_barang: r.nama_barang, satuan: r.satuan, kategori: r.kategori }))
  const namaLokasi = daftarLokasi?.find((l) => l.id_lokasi === idLokasi)?.nama ?? idLokasi

  return (
    <DaftarInventory
      initialItems={items as never}
      barangBaru={barangBaru}
      namaLokasi={namaLokasi}
    />
  )
}