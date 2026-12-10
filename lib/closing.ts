export type SumberInformasiOpt = {
  id: string
  sumber_informasi: string
  kategori_sic: string
}

export type KemitraanOpt = {
  id: string
  id_sumber_informasi: string
  kode: string
  nama: string
}

export const JENIS_CUSTOMER = [
  'Perorangan',
  'Reseller',
  'Distributor',
  'Retail',
  'Grosir',
  'New Customer',
  'Repeat Order'
] as const

export const STATUS = ['BARU', 'DIPROSES', 'SELESAI', 'BATAL'] as const

export const NO_HP = /^08\d{8,10}$/

export const isNoHpValid = (hp: unknown): hp is string =>
  typeof hp === 'string' && NO_HP.test(hp)

// NICEPAY membatasi billingEmail 40 karakter (lib/payments/nicepay.ts).
export const EMAIL_MAX = 40
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const isEmailValid = (email: unknown): email is string =>
  typeof email === 'string' && email.length <= EMAIL_MAX && EMAIL.test(email)

export function waMeLink(noHp: string | null | undefined, pesan?: string): string | null {
  const digits = (noHp ?? '').replace(/\D/g, '')
  if (!digits) return null
  const e164 = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('62')
      ? digits
      : `62${digits}`
  const dasar = `https://wa.me/${e164}`
  return pesan ? `${dasar}?text=${encodeURIComponent(pesan)}` : dasar
}

// datetime-local (WIB, tanpa zona) -> ISO UTC.
export function waktuIsoWIB(local: string): string {
  if (!local) return ''
  const d = new Date(`${local.slice(0, 16)}:00+07:00`)
  return isNaN(+d) ? '' : d.toISOString()
}

// Jadwal sampai hanya jam; tanggalnya mengikuti jadwal kirim (WIB).
export function waktuTibaIso(waktuKirim: string, jamTiba: string): string {
  if (!waktuKirim || !jamTiba) return ''
  return waktuIsoWIB(`${waktuKirim.slice(0, 10)}T${jamTiba.slice(0, 5)}`)
}

// Sumber kebenaran: master paket.jumlah_hewan. NULL fallback 1 mengikuti
// coalesce(jumlah_hewan, 1) di migrasi_paket_komponen.sql.
type BarisEkor = {
  kategori: string | null
  qty: number | null
  paket?: { jumlah_hewan?: number | null } | { jumlah_hewan?: number | null }[] | null
}

export function ekorOrderLine(line: BarisEkor): number {
  if (line.kategori !== 'PAKET') return 0
  const p = Array.isArray(line.paket) ? line.paket[0] : line.paket
  if (!p) return 0
  return Number(line.qty ?? 0) * Number(p.jumlah_hewan ?? 1)
}

export function ekorOrder(lines: BarisEkor[] | null | undefined): number {
  return (lines ?? []).reduce((s, l) => s + ekorOrderLine(l), 0)
}

export const ORDER_LINES_SELECT =
  'id_baris,nama_item,kategori,qty,harga_satuan,order_olahan(nama_olahan,kategori),paket(tipe,anak,porsi,jenis,jumlah_hewan)'

export const CLOSING_ORDERS_SELECT =
  `id_pesanan,status,tipe_pembayaran,metode_pembayaran,harga_final,qty,waktu_kirim,waktu_tiba,tanggal_transaksi,created_at,order_lines(${ORDER_LINES_SELECT})`

// ada yang jalan → DIPROSES; semua selesai → SELESAI; semua batal → BATAL.
export function statusClosing(
  orders: { status: string | null }[] | undefined | null,
): 'BARU' | 'DIPROSES' | 'SELESAI' | 'BATAL' {
  const list = orders ?? []
  if (!list.length) return 'BARU'
  if (list.every((o) => o.status === 'BATAL')) return 'BATAL'
  if (list.every((o) => o.status === 'SELESAI')) return 'SELESAI'
  if (list.some((o) => ['DIPROSES', 'SELESAI'].includes(o.status ?? ''))) return 'DIPROSES'
  return 'BARU'
}

// 'Hari' dalam zona WIB (UTC+7) — server & browser harus hitung hari yang sama,
// kalau tidak tanggal bisa beda 1 hari (hydration error + badge deadline ngawur).
export function hariWIB(iso: string | number | Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso))
}

// Paket, komposisi, dan jadwal kirim dikunci sejak H-1 (hari WIB sebelum kirim).
// H-1 inklusif: order yang sudah terlambat juga terkunci.
export function sudahH1(waktuKirim: string | null | undefined, sekarang: Date = new Date()): boolean {
  if (!waktuKirim) return false
  const kirim = new Date(waktuKirim)
  if (isNaN(+kirim)) return false
  const d = Date.parse(`${hariWIB(kirim)}T00:00:00Z`)
  const t = Date.parse(`${hariWIB(sekarang)}T00:00:00Z`)
  return Math.round((d - t) / 864e5) <= 1
}

export function tenggatLabel(iso: string | null | undefined): {
  text: string
  tone: 'now' | 'late' | 'soon' | 'none'
} {
  if (!iso) return { text: 'Jadwal belum ada', tone: 'none' }
  const d = Date.parse(`${hariWIB(iso)}T00:00:00Z`)
  const t = Date.parse(`${hariWIB(new Date())}T00:00:00Z`)
  const diff = Math.round((d - t) / 864e5)
  if (diff < 0) return { text: `Terlambat ${-diff} hari`, tone: 'late' }
  if (diff === 0) return { text: 'Kirim hari ini', tone: 'now' }
  if (diff === 1) return { text: 'Kirim besok', tone: 'soon' }
  return { text: `H-${diff}`, tone: 'soon' }
}
