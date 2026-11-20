export type HppKomponenOpt = {
  id: string
  nama_komponen: string
  kategori: string
}

// Baris master HPP (dipakai server & client; pure types).
export type HppPriceRow = {
  hpp_components_id: string
  hpp_satuan: number
  harga_jual?: number | null
  berlaku_mulai: string | null
  berlaku_sampai: string | null
}

export type HppKomposisiRow = {
  hpp_components_id: string
  nama_komponen: string
  kategori: string
  qty: number
  hpp_satuan: number
}

export type HppPaket = {
  id_paket: string
  rows: HppKomposisiRow[]
}

export type HppOverrideIn = {
  hpp_components_id: string
  qty: number
}

// Rute B: anggota grup alternatif (selector pilihan komponen saat order).
export type AlternatifOpt = {
  id: string
  nama_komponen: string
  alternatif_grup: string
}

// Grid harga jual per komponen (HEWAN / MASAKAN / NASI BOX) — harga_jual = total per (tipe, porsi).
export type HargaJualGridRow = {
  hpp_components_id: string
  tipe: string
  porsi: number
  harga_jual: number
  berlaku_mulai: string | null
  berlaku_sampai: string | null
}

// Harga master per komponen + lokasi + periode (HPP satuan; harga_jual per unit utk ONGKIR/DEKORASI).
export type HppPriceView = {
  hpp_components_id: string
  hpp_satuan: number
  harga_jual: number | null
  berlaku_mulai: string | null
  berlaku_sampai: string | null
}

export type NilaiGrid = {
  tipe: string
  porsi: number
  harga_jual: number
  berlaku_mulai: string
  berlaku_sampai: string | null
}

export function tanggalAcuan(value?: string | Date): string {
  const d = value ? new Date(value) : new Date()
  const aman = Number.isNaN(d.getTime()) ? new Date() : d
  return aman.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
}

// Normalisasi kategori komponen: 'NASI BOX' / 'NASIBOX' → 'NASIBOX'.
export function normKategori(kategori: string | null | undefined): string {
  return String(kategori ?? '').toUpperCase().replace(/[^A-Z]/g, '')
}

// Ongkir hanya untuk pengiriman jauh; tarif master dikenai per pengiriman.
export const BATAS_ONGKIR_HEWAN_KM = 15

export function jarakKenaOngkir(jarak: number | null | undefined): boolean {
  return jarak != null && Number.isFinite(jarak) && jarak > BATAS_ONGKIR_HEWAN_KM
}

// Ongkir dekorasi: gratis sampai 10 km; di atasnya dikenai tarif per km kelebihan.
export const BATAS_ONGKIR_DEKORASI_KM = 10

export function kmKelebihanDekorasi(jarak: number | null | undefined): number | null {
  if (jarak == null || !Number.isFinite(jarak) || jarak <= BATAS_ONGKIR_DEKORASI_KM) return null
  return jarak - BATAS_ONGKIR_DEKORASI_KM
}

// Baris harga yang masih berlaku untuk satu komponen, urut berlaku_mulai terbaru.
function barisHargaAktif(rows: HppPriceRow[] | null, id: string, tanggal: string): HppPriceRow[] {
  return (rows ?? [])
    .filter((r) => r.hpp_components_id === id)
    .filter((r) => (!r.berlaku_mulai || r.berlaku_mulai <= tanggal) && (!r.berlaku_sampai || r.berlaku_sampai >= tanggal))
    .sort((a, b) => String(b.berlaku_mulai ?? '').localeCompare(String(a.berlaku_mulai ?? '')))
}

export function pilihHargaHpp(rows: HppPriceRow[] | null, id: string, tanggal: string): number {
  return Number(barisHargaAktif(rows, id, tanggal)[0]?.hpp_satuan) || 0
}

// Harga jual per unit dari baris yang sama (khusus ONGKIR / DEKORASI).
export function pilihHargaJualUnit(rows: HppPriceRow[] | null, id: string, tanggal: string): number {
  return Number(barisHargaAktif(rows, id, tanggal)[0]?.harga_jual) || 0
}

// Selector grid: utamakan baris (tipe, porsi) persis; kalau tidak ada (mis. paket porsi
// custom), pakai baris tipe yang sama dengan berlaku_mulai terbaru.
export function pilihHargaJualRow(
  rows: HargaJualGridRow[] | null,
  id: string,
  tipe: string,
  porsi: number,
  tanggal: string,
): HargaJualGridRow | null {
  const cari = normKategori(tipe)
  const aktif = (rows ?? [])
    .filter((r) => r.hpp_components_id === id && normKategori(r.tipe) === cari)
    .filter((r) => (!r.berlaku_mulai || r.berlaku_mulai <= tanggal) && (!r.berlaku_sampai || r.berlaku_sampai >= tanggal))
    .map((r) => ({ ...r, porsi: Number(r.porsi), harga_jual: Number(r.harga_jual) }))
    .sort((a, b) => String(b.berlaku_mulai ?? '').localeCompare(String(a.berlaku_mulai ?? '')))
  return aktif.find((r) => r.porsi === porsi) ?? aktif[0] ?? null
}

// Satu rumus harga jual komponen untuk server (resolve) & client (modal custom).
// HEWAN/MASAKAN = harga per unit komponen; NASI BOX = rate per porsi (qty = porsi);
// ONGKIR/DEKORASI = harga per unit dari master hpp_components_price.
export function hitungHargaJualKomponen(input: {
  hpp_components_id: string
  kategori: string
  tipe: string
  porsi: number
  hargaKomponen: HppPriceRow[] | null
  grid: HargaJualGridRow[] | null
  tanggal: string
}): { ok: true; harga_satuan: number } | { ok: false; error: string } {
  const kategori = normKategori(input.kategori)
  if (kategori === 'ONGKIR' || kategori === 'DEKORASI') {
    const harga = pilihHargaJualUnit(input.hargaKomponen, input.hpp_components_id, input.tanggal)
    return harga > 0 ? { ok: true, harga_satuan: harga } : { ok: false, error: 'harga jual belum diset' }
  }
  const row = input.tipe
    ? pilihHargaJualRow(input.grid, input.hpp_components_id, input.tipe, input.porsi, input.tanggal)
    : null
  if (!row) return { ok: false, error: 'harga jual belum diset' }
  const harga = kategori === 'NASIBOX' ? Math.round(row.harga_jual / row.porsi) : row.harga_jual
  return harga > 0 ? { ok: true, harga_satuan: harga } : { ok: false, error: 'harga jual belum diset' }
}

// Validasi satu baris grid harga jual — dipakai setHargaJual (upsert) & ubahHargaJual (edit).
export function validasiBarisGrid(input: {
  tipe?: string
  porsi?: number
  harga_jual?: number
  berlaku_mulai?: string
  berlaku_sampai?: string | null
}): { error: string } | { nilai: NilaiGrid } {
  const tipe = String(input.tipe ?? '').trim().toUpperCase()
  if (!tipe) return { error: 'Tipe wajib diisi' }
  if (!Number.isInteger(input.porsi) || Number(input.porsi) < 1) return { error: 'Porsi harus bilangan bulat ≥ 1' }
  if (!Number.isFinite(input.harga_jual) || Number(input.harga_jual) < 0) return { error: 'Harga jual tidak valid' }
  if (!input.berlaku_mulai || !/^\d{4}-\d{2}-\d{2}$/.test(input.berlaku_mulai)) return { error: 'Tanggal berlaku tidak valid' }
  const sampai = input.berlaku_sampai || null
  if (sampai && !/^\d{4}-\d{2}-\d{2}$/.test(sampai)) return { error: 'Tanggal berakhir tidak valid' }
  if (sampai && sampai < input.berlaku_mulai) return { error: 'Tanggal berakhir tidak boleh sebelum berlaku mulai' }
  return {
    nilai: {
      tipe,
      porsi: Number(input.porsi),
      harga_jual: Number(input.harga_jual),
      berlaku_mulai: input.berlaku_mulai,
      berlaku_sampai: sampai,
    },
  }
}
