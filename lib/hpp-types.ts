import type { JenisPoTampil } from './po-konfigurasi'

// Add-on olahan yang sudah tercatat sebagai keterangan di PO Masak; jangan dibuatkan PO Lainnya.
export const NAMA_ADDON_PO_MASAK = new Set(['Tambahan Olahan Daging + Tulang', 'Tambahan Tumisan'])

export type HppKomponenOpt = {
  id: string
  nama_komponen: string
  kategori: string
  po_privilege?: string | null
}

// Baris master HPP (dipakai server & client; pure types).
export type HppPriceRow = {
  hpp_components_id: string
  jenis?: string
  tipe?: string
  hpp_satuan: number
  harga_jual?: number | null
  berlaku_mulai: string | null
  berlaku_sampai: string | null
}

export type HppKomposisiRow = {
  id: string
  hpp_components_id: string
  nama_komponen: string
  kategori: string
  // Varian baris komposisi (HEWAN boleh punya beberapa baris dengan varian beda).
  jenis: string
  tipe: string
  qty: number
  hpp_satuan: number
  // HPP ada tapi periodenya belum berlaku pada tanggal acuan (ditampilkan, bukan dianggap kosong).
  belum_berlaku?: boolean
  berlaku_mulai?: string | null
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
  jenis?: string
  tipe: string
  porsi: number
  harga_jual: number
  berlaku_mulai: string | null
  berlaku_sampai: string | null
}

// Harga master per komponen + lokasi + periode (HPP satuan; harga_jual per unit utk ONGKIR/DEKORASI).
export type HppPriceView = {
  hpp_components_id: string
  jenis?: string
  tipe?: string
  hpp_satuan: number
  harga_jual: number | null
  berlaku_mulai: string | null
  berlaku_sampai: string | null
}

export type NilaiGrid = {
  jenis: string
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

// Kategori-kategori ini kini memakai LAINNYA di master; nama tetap menjaga alur khusus.
export function kategoriBisnisKomponen(kategori: string | null | undefined, nama: string | null | undefined): string {
  const n = normKategori(nama)
  if (n === 'ONGKIR' || n.startsWith('ONGKIR')) return 'ONGKIR'
  if (n.includes('DEKORASI')) return 'DEKORASI'
  if (n.includes('FOTOGRAFER')) return 'FOTOGRAFER'
  return normKategori(kategori)
}

// Jenis kambing yang sah untuk lookup harga HEWAN. Nilai paket seperti 'baby boy'
// adalah label anak, bukan jenis kambing, jadi tidak boleh dipakai sebagai jenis.
export const adalahJenisKambing = (s: string | null | undefined): boolean =>
  ['betina', 'jantan'].includes(String(s ?? '').trim().toLowerCase())

// Bentuk kanonik agar cocok dengan opsi UI (Betina/Jantan), lookup tetap case-insensitive.
const kanonikJenis = (s: string): string => {
  const v = s.trim().toLowerCase()
  return v === 'betina' ? 'Betina' : v === 'jantan' ? 'Jantan' : ''
}

// Paket hanya menang bila memang berisi betina/jantan; selain itu pakai pilihan user.
export const jenisKambingEfektif = (
  jenisPaket: string | null | undefined,
  pilihan: string | null | undefined,
): string => {
  const paket = String(jenisPaket ?? '').trim()
  if (adalahJenisKambing(paket)) return kanonikJenis(paket)
  const pil = String(pilihan ?? '').trim()
  return adalahJenisKambing(pil) ? kanonikJenis(pil) : ''
}

// Bentuk minimal baris order untuk menentukan jenis PO yang relevan.
export type BarisPoSumber = {
  kategori?: string | null
  jenis_baris?: string | null
  nama_item?: string | null
  order_line_components?: { kategori_komponen: string | null; nama_komponen?: string | null }[] | null
}

// Lainnya juga tersedia pada order terjadwal agar staf bisa membuat PO kurir,
// termasuk saat komponen ongkir customer tidak dibuat karena tarif gratis.
export function jenisPoTersedia(lines: BarisPoSumber[], adaJadwalKirim = false): JenisPoTampil[] {
  const komponen = new Set<string>()
  for (const l of lines) {
    for (const c of l.order_line_components ?? []) {
      komponen.add(kategoriBisnisKomponen(c.kategori_komponen, c.nama_komponen))
    }
  }
  const hasil: JenisPoTampil[] = []
  if (komponen.has('HEWAN')) hasil.push('hewan')
  if (komponen.has('MASAKAN') || komponen.has('NASIBOX')) hasil.push('masak')
  const adaAddon = lines.some(
    (l) =>
      (l.jenis_baris === 'ADDON_NON_INVENTORY' || l.jenis_baris === 'ADDON_INVENTORY') &&
      l.kategori !== 'Ongkos Kirim' &&
      !NAMA_ADDON_PO_MASAK.has(String(l.nama_item ?? '')),
  )
  if (adaJadwalKirim || adaAddon || komponen.has('DEKORASI') || komponen.has('FOTOGRAFER') || komponen.has('BIDAN')) {
    hasil.push('lainnya')
  }
  return hasil
}

// Vendor cocok untuk satu item: privilege item wajib dimiliki; add-on umum
// (tanpa privilege) boleh ditangani vendor yang punya minimal satu privilege non-khusus.
export function vendorCocokPrivilege(
  privileges: readonly string[],
  privilegeItem: string | null | undefined,
  khusus: ReadonlySet<string>,
): boolean {
  if (privilegeItem) return privileges.includes(privilegeItem)
  return privileges.some((p) => !khusus.has(p))
}

// Vendor cocok untuk sekumpulan item yang dipilih: harus mencakup semua privilege
// yang dibutuhkan, dan untuk add-on umum minimal punya satu privilege non-khusus.
export function vendorCocokItems(
  privileges: readonly string[],
  dibutuhkan: ReadonlySet<string>,
  adaUmum: boolean,
  khusus: ReadonlySet<string>,
): boolean {
  if (![...dibutuhkan].every((p) => privileges.includes(p))) return false
  if (adaUmum && !privileges.some((p) => !khusus.has(p))) return false
  return true
}

// Baris lookup kategori komponen (tabel public.kategori_komponen).
export type KategoriKomponen = {
  kode: string
  nama_komponen: string
  coa_id?: string | null
}

// Ongkir hewan punya dua nama di master (lama + live); keduanya dianggap sama.
export function adalahOngkirHewan(nama: string | null | undefined): boolean {
  const n = String(nama ?? '').trim().toLowerCase()
  return n === 'ongkir' || n === 'ongkir hewan aqiqah'
}

// Ongkir hanya untuk pengiriman jauh; tarif master dikenai per pengiriman.
export const BATAS_ONGKIR_HEWAN_KM = 15

export function jarakKenaOngkir(jarak: number | null | undefined): boolean {
  return jarak != null && Number.isFinite(jarak) && jarak > BATAS_ONGKIR_HEWAN_KM
}

// Ongkir hewan: nominal manual > 0 menang (jarak jadi info saja); kosong = tarif master
// bila jarak kena ongkir. Dipakai UI & server agar hitungan tidak bercabang.
export function hargaOngkirHewan(
  manual: number | null | undefined,
  jarakKm: number | null | undefined,
  hargaMaster: number,
): number {
  const m = Number(manual)
  if (Number.isFinite(m) && m > 0) return m
  return jarakKenaOngkir(jarakKm) ? hargaMaster : 0
}

// Ongkir dekorasi: gratis sampai 10 km; di atasnya dikenai tarif per km kelebihan.
export const BATAS_ONGKIR_DEKORASI_KM = 10

export function kmKelebihanDekorasi(jarak: number | null | undefined): number | null {
  if (jarak == null || !Number.isFinite(jarak) || jarak <= BATAS_ONGKIR_DEKORASI_KM) return null
  return jarak - BATAS_ONGKIR_DEKORASI_KM
}

const normJenis = (j: string | null | undefined) => String(j ?? '').trim().toLowerCase()

// Baris harga yang masih berlaku untuk satu komponen+jenis+tipe, urut berlaku_mulai terbaru.
function barisHargaAktif(
  rows: HppPriceRow[] | null,
  id: string,
  tanggal: string,
  jenis = '',
  tipe?: string,
): HppPriceRow[] {
  return (rows ?? [])
    .filter((r) => r.hpp_components_id === id)
    .filter((r) => normJenis(r.jenis) === normJenis(jenis))
    .filter((r) => tipe == null || String(r.tipe ?? '') === tipe)
    .filter((r) => (!r.berlaku_mulai || r.berlaku_mulai <= tanggal) && (!r.berlaku_sampai || r.berlaku_sampai >= tanggal))
    .sort((a, b) => String(b.berlaku_mulai ?? '').localeCompare(String(a.berlaku_mulai ?? '')))
}

export function pilihHargaHpp(
  rows: HppPriceRow[] | null,
  id: string,
  tanggal: string,
  jenis = '',
  tipe?: string,
): number {
  return Number(barisHargaAktif(rows, id, tanggal, jenis, tipe)[0]?.hpp_satuan) || 0
}

// Harga jual per unit dari baris yang sama (khusus ONGKIR / DEKORASI / FOTOGRAFER).
export function pilihHargaJualUnit(
  rows: HppPriceRow[] | null,
  id: string,
  tanggal: string,
  jenis = '',
): number {
  return Number(barisHargaAktif(rows, id, tanggal, jenis)[0]?.harga_jual) || 0
}

// Selector grid: utamakan baris (jenis, tipe, porsi) persis; kalau tidak ada (mis. paket
// porsi custom), pakai baris jenis+tipe yang sama dengan berlaku_mulai terbaru.
export function pilihHargaJualRow(
  rows: HargaJualGridRow[] | null,
  id: string,
  tipe: string,
  porsi: number,
  tanggal: string,
  jenis = '',
): HargaJualGridRow | null {
  const cari = normKategori(tipe)
  const aktif = (rows ?? [])
    .filter((r) => r.hpp_components_id === id && normKategori(r.tipe) === cari)
    .filter((r) => normJenis(r.jenis) === normJenis(jenis))
    .filter((r) => (!r.berlaku_mulai || r.berlaku_mulai <= tanggal) && (!r.berlaku_sampai || r.berlaku_sampai >= tanggal))
    .map((r) => ({ ...r, porsi: Number(r.porsi), harga_jual: Number(r.harga_jual) }))
    .sort((a, b) => String(b.berlaku_mulai ?? '').localeCompare(String(a.berlaku_mulai ?? '')))
  return aktif.find((r) => r.porsi === porsi) ?? aktif[0] ?? null
}

// Satu rumus harga jual komponen untuk server (resolve) & client (modal custom).
// HEWAN/MASAKAN = grid varian; NASI BOX = grid tarif per porsi (qty = porsi);
// kategori lain memakai harga per unit dari master hpp_components_price.
export function hitungHargaJualKomponen(input: {
  hpp_components_id: string
  kategori: string
  jenis?: string
  tipe: string
  porsi: number
  hargaKomponen: HppPriceRow[] | null
  grid: HargaJualGridRow[] | null
  tanggal: string
}): { ok: true; harga_satuan: number } | { ok: false; error: string } {
  const kategori = normKategori(input.kategori)
  if (kategoriHargaPerUnit(kategori)) {
    const harga = pilihHargaJualUnit(input.hargaKomponen, input.hpp_components_id, input.tanggal, input.jenis)
    return harga > 0 ? { ok: true, harga_satuan: harga } : { ok: false, error: 'harga jual belum diset' }
  }
  const row = input.tipe
    ? pilihHargaJualRow(input.grid, input.hpp_components_id, input.tipe, input.porsi, input.tanggal, input.jenis)
    : null
  if (!row) return { ok: false, error: 'harga jual belum diset' }
  const harga = kategori === 'NASIBOX' ? Math.round(row.harga_jual / row.porsi) : row.harga_jual
  return harga > 0 ? { ok: true, harga_satuan: harga } : { ok: false, error: 'harga jual belum diset' }
}

// Validasi satu baris grid harga jual — dipakai setHargaJual (upsert) & ubahHargaJual (edit).
export function validasiBarisGrid(input: {
  jenis?: string
  tipe?: string
  porsi?: number
  harga_jual?: number
  berlaku_mulai?: string
  berlaku_sampai?: string | null
}): { error: string } | { nilai: NilaiGrid } {
  const jenis = String(input.jenis ?? '').trim()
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
      jenis,
      tipe,
      porsi: Number(input.porsi),
      harga_jual: Number(input.harga_jual),
      berlaku_mulai: input.berlaku_mulai,
      berlaku_sampai: sampai,
    },
  }
}

// --- Periode HPP: keputusan simpan agar tidak menabrak EXCLUDE anti-overlap. ---

export type HppPeriode = {
  id: string
  berlaku_mulai: string | null
  berlaku_sampai: string | null
}

export type HppAksi =
  // Update baris `id` menjadi periode baru; `potong` = id baris sebelumnya yang harus
  // dipangkas ke X-1 karena kini beririsan.
  | { aksi: 'update'; id: string; potong: string[] }
  // Tutup baris `tutupId` di `tutupSampai`, lalu insert periode baru.
  | { aksi: 'tutup-insert'; tutupId: string; tutupSampai: string }
  | { aksi: 'insert' }

export function tanggalSebelum(tanggal: string): string {
  const d = new Date(`${tanggal}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

// Invarian: maksimal satu periode open-ended (berlaku_sampai null) per kunci.
// - Baris open-ended belum berlaku (mulai >= X) -> timpa baris itu (geser ke X), pangkas
//   pendahulunya yang berakhir >= X.
// - Baris open-ended sudah aktif (mulai < X) -> tutup di X-1 lalu insert.
// - Tidak ada open-ended tapi ada baris tepat di X -> update baris itu.
// - Selain itu -> insert.
export function pilihAksiHpp(rows: HppPeriode[], X: string): HppAksi {
  const urut = [...rows].sort((a, b) =>
    String(a.berlaku_mulai ?? '').localeCompare(String(b.berlaku_mulai ?? '')),
  )
  const open = [...urut].reverse().find((r) => r.berlaku_sampai == null)
  if (open) {
    if (String(open.berlaku_mulai ?? '') >= X) {
      const potong = urut
        .filter((r) => r.id !== open.id)
        .filter((r) => String(r.berlaku_sampai ?? '9999-12-31') >= X && String(r.berlaku_mulai ?? '') < X)
        .map((r) => r.id)
      return { aksi: 'update', id: open.id, potong }
    }
    return { aksi: 'tutup-insert', tutupId: open.id, tutupSampai: tanggalSebelum(X) }
  }
  const tepat = urut.find((r) => String(r.berlaku_mulai ?? '') === X)
  if (tepat) return { aksi: 'update', id: tepat.id, potong: [] }
  return { aksi: 'insert' }
}

// Hanya kategori ini memakai grid harga jual; kategori lain memakai harga per unit.
export const KATEGORI_GRID = new Set(['HEWAN', 'MASAKAN', 'NASIBOX'])
export const kategoriHargaPerUnit = (kategori: string) => !KATEGORI_GRID.has(normKategori(kategori))

// HPP komponen: unit memakai baris flat (jenis/tipe diabaikan), lainnya memakai varian paket.
export function pilihHargaHppKomponen(
  rows: HppPriceRow[] | null,
  id: string,
  tanggal: string,
  kategori: string,
  jenis = '',
  tipe?: string,
): number {
  const unit = kategoriHargaPerUnit(kategori)
  return pilihHargaHpp(rows, id, tanggal, unit ? '' : jenis, unit ? undefined : tipe)
}

// Jenis kambing untuk tampilan HPP: paket hanya dipakai bila betina/jantan.
// Selain itu pilih Betina bila tersedia, lalu opsi pertama, default Betina.
export function jenisHewanTampilan(
  jenisPaket: string | null | undefined,
  rows: HppPriceRow[] | null,
  idKomponen: string,
): string {
  const paket = String(jenisPaket ?? '').trim()
  if (adalahJenisKambing(paket)) return paket
  const tersedia = [
    ...new Set(
      (rows ?? [])
        .filter((r) => r.hpp_components_id === idKomponen)
        .map((r) => String(r.jenis ?? '').trim())
        .filter(adalahJenisKambing),
    ),
  ]
  if (tersedia.some((j) => j.toLowerCase() === 'betina')) return 'Betina'
  return tersedia[0] ?? 'Betina'
}

// Baris HPP terdekat yang belum berlaku (mulai setelah tanggal), unit-aware. Untuk ditampilkan
// sebagai "belum berlaku" alih-alih dianggap kosong.
export function pilihHppBerikut(
  rows: HppPriceRow[] | null,
  id: string,
  tanggal: string,
  kategori: string,
  jenis = '',
  tipe?: string,
): { hpp_satuan: number; berlaku_mulai: string } | null {
  const unit = kategoriHargaPerUnit(kategori)
  const j = String(unit ? '' : jenis).trim().toLowerCase()
  const t = unit ? undefined : tipe
  const berikut = (rows ?? [])
    .filter((r) => r.hpp_components_id === id)
    .filter((r) => String(r.jenis ?? '').trim().toLowerCase() === j)
    .filter((r) => t == null || String(r.tipe ?? '') === t)
    .filter((r) => !!r.berlaku_mulai && r.berlaku_mulai > tanggal)
    .sort((a, b) => String(a.berlaku_mulai ?? '').localeCompare(String(b.berlaku_mulai ?? '')))[0]
  return berikut
    ? { hpp_satuan: Number(berikut.hpp_satuan) || 0, berlaku_mulai: berikut.berlaku_mulai as string }
    : null
}
