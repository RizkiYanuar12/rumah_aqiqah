export type ResepRow = {
  id_paket: string
  sku: string
  nama_barang: string
  basis: 'PORSI' | 'ANAK' | 'PAKET'
  satuan: string | null
  stock: number
}

export type ResepPaket = {
  id_paket: string
  nama_paket: string
  tipe: string
  anak: string
  jenis: string
  porsi: number
  harga: number
  kategori: string
  is_active: boolean
  rows: ResepRow[]
}
