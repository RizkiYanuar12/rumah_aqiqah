import type { HppOverrideIn } from '../hpp-types'

export type AddonIn = { id_paket: string; qty: number }

export type InventoryIn = { sku: string; qty: number; harga: number }

// Varian per baris custom (A: satu order boleh punya Hewan Betina A + Hewan Betina B).
// jenis/tipe kosong = ikut varian level order.
export type KomponenCustomIn = { hpp_components_id: string; qty: number; jenis?: string; tipe?: string }

export type { HppOverrideIn }

export type RincianIn = {
  paket_id: string
  qty: number
  olahan_daging: string
  olahan_jeroan: string
  addons: AddonIn[]
  inventory: InventoryIn[]
  hpp_overrides?: HppOverrideIn[]
  // Rute B: komponen pilihan user untuk grup alternatif yang tersisa (NGEMIX).
  pilihan_komponen?: string[]
  // Jenis hewan (Betina/Jantan); kosong = pakai jenis dari paket (hanya bila paket berisi betina/jantan).
  jenis_hewan?: string
  // Custom: daftar komponen eksplisit pengganti komposisi paket + jumlah porsi.
  // Non-empty = mode custom penuh (abaikan hpp_overrides/pilihan_komponen).
  komponen_custom?: KomponenCustomIn[]
  porsi_custom?: number
  tipe_pembayaran: string
  metode_pembayaran: string
  diskon: number
  // Jarak antar (km) dari input CSO; > 15 km menambah baris ongkir hewan otomatis.
  jarak_kirim_hewan?: number | null
  // Nominal ongkir hewan manual; > 0 menimpa tarif master, kosong/0 = otomatis.
  ongkir_nominal_hewan?: number | null
  // Jarak dekorasi (km); > 10 km menambah baris Ongkir Dekorasi (per km kelebihan).
  jarak_kirim_dekorasi?: number | null
  // Olahan tambahan: id olahan kategori OLAHAN_TUMIS / OLAHAN_AYAM / OLAHAN_TELUR.
  olahan_tumis?: string
  olahan_ayam?: string
  olahan_telur?: string
  // Closing pemilik order: sumber jumlah anak untuk resep basis ANAK.
  closing_id?: number | null
}

export type OrderDetailIn = RincianIn & {
  closing_id: number | null
  closerMasterId: string
  closerNama: string
  tanggal_transaksi?: string
  waktu_penyembelihan?: string | null
  jadwal_kirim: string
  waktu_tiba: string
  userId: string
  idLokasi: string
}

export type EditRincianIn = RincianIn & {
  waktu_penyembelihan: string | null
  jadwal_kirim: string
  waktu_tiba: string
}

export type OrderResult =
  | { ok: true; order_id: number; harga_final: number; warnings?: string[] }
  | { ok: false; error: string; status: number }

export type LineComponent = {
  nama_komponen: string
  kategori_komponen: string
  coa_id: string | null
  qty: number
  harga_satuan: number
  hpp_satuan: number
  hpp_components_id: string | null
  // Snapshot variant for HEWAN; non-variant components use empty string.
  jenis: string
  // Snapshot tipe varian (A–E); kosong untuk komponen tanpa varian.
  tipe: string
}

// Hasil resolveRincian: rincian yang sudah divalidasi dari DB + total dihitung server.
export type RincianOk = {
  paketMaster: {
    id: string;
    nama_paket: string;
    harga: number;
    porsi: number | null;
    tipe: string | null;
    jenis: string | null
  }

  olahanDaging: {
    id_olahan: string;
    nama_olahan: string;
    kategori: string;
  }

  olahanJeroan: {
    id_olahan: string;
    nama_olahan: string;
    kategori: string
  }

  olahanTumis?: {
    id_olahan: string;
    nama_olahan: string;
    kategori: string
  }

  olahanAyam?: {
    id_olahan: string;
    nama_olahan: string;
    kategori: string
  }

  olahanTelur?: {
    id_olahan: string;
    nama_olahan: string;
    kategori: string
  }

  additionalUpgradeRows: {
    id: string;
    nama_produk: string;
    harga_jual: number;
    hpp: number;
    qty: number
  }[]

  inventoryRows: {
    sku: string;
    nama_barang: string;
    qty: number;
    harga: number;
    hpp: number
  }[]

  paketBomRows: {
    sku: string;
    qty: number;
    hpp: number
  }[]

  paketComponents: LineComponent[]

  // Ongkir (hewan / dekorasi); kosong = gratis atau harga belum diset.
  ongkirLines: LineComponent[]

  harga_final: number

  warnings: string[]
}

// Snapshot add-on dari baris order lama: dipakai saat master sudah dihapus permanen.
export type AddonSnapshot = {
  nama_produk: string
  harga_jual: number
  hpp: number
}
