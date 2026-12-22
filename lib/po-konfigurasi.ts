export type JenisPo = 'hewan' | 'masak'
// PO generik add-on. Bukan anggota KONFIG_PO agar 4 jenis lama tetap utuh.
export type JenisPoLainnya = 'lainnya'
export type JenisPoTampil = JenisPo | JenisPoLainnya

export type PoItem = {
  nama_customer: string | null
  item: string
  keterangan: string | null
  tgl_penyembelihan: string | null
  tgl_kirim: string | null
  harga: number
  qty: number
  // Hanya dipakai PO Lainnya: penautan ke baris order + status pilihan di dialog.
  id_baris?: string
  coa_id?: string | null
  dipilih?: boolean
  terkunci_vendor?: string | null
  po_privilege?: string | null
  tidak_cocok_vendor?: boolean
}

export const KONFIG_PO: Record<JenisPo, {
  tabel: string
  tabelVendor: string
  privilege: 'HEWAN' | 'MASAK' | 'DEKORASI' | 'FOTOGRAFER'
  kategori: string
  coa: string
  kolomExpense: string
  awalanNoPo: string
  label: string
}> = {
  hewan: {
    tabel: 'po_hewan',
    tabelVendor: 'vendor',
    privilege: 'HEWAN',
    kategori: 'HEWAN',
    coa: 'Pembelian Hewan',
    kolomExpense: 'id_po',
    awalanNoPo: '',
    label: 'hewan',
  },
  masak: {
    tabel: 'po_masak',
    tabelVendor: 'vendor',
    privilege: 'MASAK',
    kategori: 'MASAKAN',
    coa: 'Biaya Masak',
    kolomExpense: 'id_po_masak',
    awalanNoPo: 'M',
    label: 'masak',
  },
}

// PO Lainnya: satu tabel, satu set kode untuk semua add-on non hewan/masak.
export const KONFIG_PO_LAINNYA = {
  tabel: 'po_lainnya',
  tabelVendor: 'vendor',
  kategori: 'ADDON',
  coa: 'Pendapatan Lain-lain',
  kolomExpense: 'id_po_lainnya',
  awalanNoPo: 'L',
  label: 'lainnya',
} as const

export const nomorPo = (tgl: string, idPesanan: number, jenis: JenisPo = 'hewan') =>
  KONFIG_PO[jenis].awalanNoPo + tgl.replace(/-/g, '').slice(2) + String(idPesanan).padStart(4, '0')

// Suffix vendor menjaga keunikan saat satu order punya beberapa PO (vendor berbeda).
export const nomorPoLainnya = (tgl: string, idPesanan: number, idVendor: number) =>
  KONFIG_PO_LAINNYA.awalanNoPo +
  tgl.replace(/-/g, '').slice(2) +
  String(idPesanan).padStart(4, '0') +
  '-' +
  idVendor

export const labelPoLainnya = (items: { item: string }[]) => {
  const nama = [...new Set(items.map((it) => String(it.item ?? '').trim()).filter(Boolean))]
  const teks = nama.join(' / ')
  return teks.length > 60 ? `${teks.slice(0, 57)}…` : teks
}

export const totalPo = (items: PoItem[]) =>
  items.reduce((s, it) => s + Number(it.harga) * Number(it.qty), 0)

// Harga manual dari form menang bila valid (> 0); selain itu pakai harga master.
export const hargaPoEfektif = (master: number, input: unknown): number => {
  const n = Number(input)
  return Number.isFinite(n) && n > 0 ? n : Number(master)
}

// Buang item yang dipindah ke PO lain; item tanpa id_baris tidak bisa dipindah.
export const tanpaItemPo = <T extends { id_baris?: string }>(
  items: T[],
  ids: ReadonlySet<string>,
): T[] => items.filter((it) => !it.id_baris || !ids.has(it.id_baris))

const URUTAN_OLAHAN = ['OLAHAN_DAGING', 'OLAHAN_TULANG_JEROAN']

export const gabungKeteranganOlahan = (
  rows: { nama_olahan: string | null; kategori: string | null }[],
): string | null => {
  const names = [...rows]
    .sort((a, b) => {
      const ia = URUTAN_OLAHAN.indexOf(a.kategori ?? '')
      const ib = URUTAN_OLAHAN.indexOf(b.kategori ?? '')
      return (ia < 0 ? URUTAN_OLAHAN.length : ia) - (ib < 0 ? URUTAN_OLAHAN.length : ib)
    })
    .map((r) => String(r.nama_olahan ?? '').trim())
    .filter(Boolean)
  return names.length ? [...new Set(names)].join(', ') : null
}
