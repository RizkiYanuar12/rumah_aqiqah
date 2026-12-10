export type JenisPo = 'hewan' | 'masak' | 'dekorasi' | 'fotografer'

export type PoItem = {
  nama_customer: string | null
  item: string
  keterangan: string | null
  jam_kirim: string | null
  tgl_penyembelihan: string | null
  tgl_kirim: string | null
  harga: number
  qty: number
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
  dekorasi: {
    tabel: 'po_dekorasi',
    tabelVendor: 'vendor',
    privilege: 'DEKORASI',
    kategori: 'DEKORASI',
    coa: 'Pendapatan Lain-lain',
    kolomExpense: 'id_po_dekorasi',
    awalanNoPo: 'D',
    label: 'dekorasi',
  },
  fotografer: {
    tabel: 'po_fotografer',
    tabelVendor: 'vendor',
    privilege: 'FOTOGRAFER',
    kategori: 'FOTOGRAFER',
    coa: 'Pendapatan Lain-lain',
    kolomExpense: 'id_po_fotografer',
    awalanNoPo: 'F',
    label: 'fotografer',
  },
}

export const nomorPo = (tgl: string, idPesanan: number, jenis: JenisPo = 'hewan') =>
  KONFIG_PO[jenis].awalanNoPo + tgl.replace(/-/g, '').slice(2) + String(idPesanan).padStart(4, '0')

export const totalPo = (items: PoItem[]) =>
  items.reduce((s, it) => s + Number(it.harga) * Number(it.qty), 0)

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
