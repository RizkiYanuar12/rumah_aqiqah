export type JenisPo = 'hewan' | 'masak'

export type PoItem = {
  nama_customer: string | null
  item: string
  keterangan: string | null
  jam_kirim: string | null
  harga: number
  qty: number
}

export const KONFIG_PO: Record<JenisPo, {
  tabel: string
  kategori: string
  coa: string
  kolomExpense: string
  awalanNoPo: string
  label: string
}> = {
  hewan: {
    tabel: 'po_hewan',
    kategori: 'HEWAN',
    coa: 'Pembelian Hewan',
    kolomExpense: 'id_po',
    awalanNoPo: '',
    label: 'hewan',
  },
  masak: {
    tabel: 'po_masak',
    kategori: 'MASAKAN',
    coa: 'Biaya Masak',
    kolomExpense: 'id_po_masak',
    awalanNoPo: 'M',
    label: 'masak',
  },
}

export const nomorPo = (tgl: string, idPesanan: number, jenis: JenisPo = 'hewan') =>
  KONFIG_PO[jenis].awalanNoPo + tgl.replace(/-/g, '').slice(2) + String(idPesanan).padStart(4, '0')

export const totalPo = (items: PoItem[]) =>
  items.reduce((s, it) => s + Number(it.harga) * Number(it.qty), 0)
