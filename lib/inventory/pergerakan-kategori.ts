export const BATAS_MUTASI = 1000

export type KategoriPergerakan =
  | 'KE_ORDER'
  | 'TRANSFER_KELUAR'
  | 'DITERIMA_CABANG'
  | 'KEMBALI_PUSAT'
  | 'PEMBATALAN'
  | 'TANPA_REFERENSI'

export type MutasiKategoriInput = {
  jenis: string | null
  id_lokasi?: string | null
  order_id?: number | string | null
  id_lokasi_tujuan?: string | null
  id_batch?: string | null
}

export function kategorikan(m: MutasiKategoriInput): KategoriPergerakan | null {
  const jenis = String(m.jenis ?? '').trim().toUpperCase()
  const orderId = m.order_id == null ? null : Number(m.order_id)
  if (jenis === 'BATAL') return 'PEMBATALAN'
  if (jenis === 'KELUAR') {
    if (orderId !== null && Number.isFinite(orderId) && orderId > 0) return 'KE_ORDER'
    if (m.id_lokasi_tujuan) return 'TRANSFER_KELUAR'
    return 'TANPA_REFERENSI'
  }
  if (jenis === 'MASUK') {
    if (!m.id_batch) return null
    return String(m.id_lokasi ?? '').toUpperCase() === 'PUSAT' ? 'KEMBALI_PUSAT' : 'DITERIMA_CABANG'
  }
  return null
}

// Transfer yang berasal dari pengajuan restock: PUSAT keluar, cabang menerima,
// dan pengembalian stok ke PUSAT saat pengajuan dibatalkan.
export function transferDariPengajuan(m: MutasiKategoriInput): boolean {
  if (!m.id_batch) return false
  const kategori = kategorikan(m)
  return (
    kategori === 'TRANSFER_KELUAR' ||
    kategori === 'DITERIMA_CABANG' ||
    kategori === 'KEMBALI_PUSAT' ||
    kategori === 'PEMBATALAN'
  )
}

export function labelStatusBayar(status?: string | null): string {
  switch (String(status ?? '').trim().toUpperCase()) {
    case 'LUNAS':
      return 'Lunas'
    case 'ON_PROGRESS':
      return 'Belum lunas'
    case 'BELUM_BAYAR':
      return 'Belum bayar'
    default:
      return status ? String(status) : '—'
  }
}

export function ringkas(rows: { kategori: KategoriPergerakan; qty: number }[]) {
  const out = {
    qtyKeOrder: 0,
    qtyTransferKeluar: 0,
    qtyDiterimaCabang: 0,
    qtyKembaliPusat: 0,
    qtyPembatalan: 0,
    tanpaReferensi: 0,
  }
  for (const r of rows) {
    const qty = Number(r.qty) || 0
    if (r.kategori === 'KE_ORDER') out.qtyKeOrder += qty
    else if (r.kategori === 'TRANSFER_KELUAR') out.qtyTransferKeluar += qty
    else if (r.kategori === 'DITERIMA_CABANG') out.qtyDiterimaCabang += qty
    else if (r.kategori === 'KEMBALI_PUSAT') out.qtyKembaliPusat += qty
    else if (r.kategori === 'PEMBATALAN') out.qtyPembatalan += qty
    else if (r.kategori === 'TANPA_REFERENSI') out.tanpaReferensi += 1
  }
  return out
}
