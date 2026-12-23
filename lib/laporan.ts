// Helper murni untuk laporan branch operation (tanpa React / server-only) — bisa di-assert mandiri.

export type BranchDetailRow = {
  id_pesanan: number
  id_lokasi: string
  nama_cabang: string | null
  closer_id: string | null
  closer_nama: string | null
  closer_jabatan: string | null
  nama_customer: string | null
  no_hp: string | null
  varian: string | null
  tanggal_input: string | null
  tanggal_transaksi: string | null
  tanggal_kirim: string | null
  id_baris: string
  jenis_baris: string | null
  nama_produk: string | null
  kode_coa: string | null
  nama_coa: string | null
  produk_kategori: string | null
  diskon: number | string | null
  nominal_total: number | string | null
  nominal_bayar: number | string | null
  tipe_pembayaran: string | null
  status_bayar: string | null
  metode_pembayaran: string | null
  sumber_informasi: string | null
  kategori_sic: string | null
  qty: number | string | null
  harga_produk: number | string | null
  total_transaksi: number | string | null
  hpp_satuan: number | string | null
  hpp_inventory: number | string | null
  total_hpp: number | string | null
  sisa_bayar: number | string | null
}

export type ExpenseRow = {
  id_lokasi: string
  coa_id: string | null
  tanggal_pengeluaran: string | null
  amount: number | string | null
}

export type PembayaranKasRow = {
  order_id: number
  paid_at: string | null
  created_at: string | null
  total_bayar: number | string | null
  jenis_transaksi: string | null
  status_payment: string | null
}

export type Periode = 'hari' | 'bulan' | 'kuartal' | 'tahun'

export type ArusKasBucket = {
  key: string
  label: string
  judul: string
  masuk: number
  keluar: number
  bersih: number
}

export type CoaOpt = { id: string; kode_coa: string | null; nama_coa: string }

export type LokasiOpt = { id_lokasi: string; nama: string }

// Satu baris per pembelian paket (order_lines jenis_baris = 'PAKET').
export type PaketRow = {
  nama_item: string
  qty: number | string | null
  harga_satuan: number | string | null
  id_lokasi: string
  tanggal_transaksi: string | null
}

export const num = (v: number | string | null | undefined) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

// Data lama menyimpan add-on non-inventory dua kali: baris pendapatan dan
// baris HPP tanpa COA/harga. Satukan keduanya saat dibaca agar laporan historis
// tetap menampilkan satu baris dan total HPP-nya tetap terjaga.
export function gabungBarisAddonLama(rows: BranchDetailRow[]): BranchDetailRow[] {
  const hasil = rows.map((row) => ({ ...row }))
  const indexPendapatan = new Map<string, number>()
  const key = (row: BranchDetailRow) => `${row.id_pesanan}:${row.id_baris}:${row.nama_produk ?? ''}`

  hasil.forEach((row, index) => {
    if (row.jenis_baris === 'ADDON_NON_INVENTORY' && num(row.total_transaksi) > 0) {
      indexPendapatan.set(key(row), index)
    }
  })

  const hapus = new Set<number>()
  hasil.forEach((row, index) => {
    const placeholder =
      row.jenis_baris === 'ADDON_NON_INVENTORY' &&
      num(row.harga_produk) === 0 &&
      num(row.total_transaksi) === 0 &&
      !row.nama_coa &&
      !row.kode_coa
    if (!placeholder) return

    const indexUtama = indexPendapatan.get(key(row))
    if (indexUtama === undefined) return

    const utama = hasil[indexUtama]
    utama.total_hpp = num(utama.total_hpp) + num(row.total_hpp)
    if (num(utama.hpp_satuan) === 0) utama.hpp_satuan = row.hpp_satuan
    hapus.add(index)
  })

  return hasil.filter((_, index) => !hapus.has(index))
}

export const tanggal = (v: string | null | undefined) => (v ? v.slice(0, 10) : '')

export const csvCell = (v: string | number | null | undefined) =>
  `"${String(v ?? '').replace(/"/g, '""')}"`

export const STATUS_STYLE: Record<string, string> = {
  SELESAI: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  DIPROSES: 'border-amber-200 bg-amber-50 text-amber-700',
  'BELUM DIPROSES': 'border-pink-300 bg-pink-50 text-pink-700',
  BATAL: 'border-red-200 bg-red-50 text-red-600',
  LUNAS: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  ON_PROGRESS: 'border-amber-200 bg-amber-50 text-amber-700',
  BELUM_BAYAR: 'border-red-200 bg-red-50 text-red-600',
}

// ADDON_INVENTORY menyimpan HPP di total baris, bukan per satuan.
export const hppSatuanLaporan = (r: BranchDetailRow) =>
  r.jenis_baris === 'ADDON_INVENTORY'
    ? (num(r.qty) > 0 ? num(r.hpp_inventory) / num(r.qty) : 0)
    : num(r.hpp_satuan)

// Tanggal WIB dari timestamp (hariWIB di lib/closing tidak diimpor agar check script tetap berdiri sendiri).
const tanggalWib = (iso: string) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso))

// Baris diakui di laporan penjualan hanya bila pembayaran LUNAS dan tanggal
// kirim (WIB) sudah tiba/tidak mundur dari hari ini.
export function barisPenjualanMasuk(
  row: Pick<BranchDetailRow, 'status_bayar' | 'tanggal_kirim'>,
  hariIni: string,
): boolean {
  if (row.status_bayar !== 'LUNAS' || !row.tanggal_kirim) return false
  return tanggalWib(row.tanggal_kirim) <= hariIni
}

// Total per order (hindari double count baris komponen) + HPP akumulasi.
export function hitungTotal(list: BranchDetailRow[]) {
  const perOrder = new Map<number, { total: number; bayar: number; sisa: number }>()
  let hpp = 0
  for (const r of list) {
    hpp += num(r.total_hpp)
    if (!perOrder.has(r.id_pesanan)) {
      perOrder.set(r.id_pesanan, {
        total: num(r.nominal_total),
        bayar: num(r.nominal_bayar),
        sisa: num(r.sisa_bayar),
      })
    }
  }
  const ringkas = [...perOrder.values()].reduce(
    (acc, o) => ({
      akrual: acc.akrual + o.total,
      realisasi: acc.realisasi + o.bayar,
      piutang: acc.piutang + o.sisa,
    }),
    { akrual: 0, realisasi: 0, piutang: 0 },
  )
  return { order: perOrder.size, ...ringkas, hpp }
}

// Kas masuk = baris PAYMENT berstatus lunas; refund/pending/invalid bukan arus kas.
export const STATUS_KAS_MASUK = new Set(['PAID', 'PAID&PAYMENT'])

const JUMLAH_BUCKET: Record<Periode, number> = { hari: 30, bulan: 12, kuartal: 8, tahun: 5 }

// Daftar kunci bucket periode terakhir yang berakhir di `akhir` (YYYY-MM-DD).
export function daftarBucket(periode: Periode, akhir: string): string[] {
  const end = new Date(`${akhir}T00:00:00Z`)
  const keys: string[] = []
  if (periode === 'hari') {
    for (let i = JUMLAH_BUCKET.hari - 1; i >= 0; i--) {
      const d = new Date(end)
      d.setUTCDate(d.getUTCDate() - i)
      keys.push(d.toISOString().slice(0, 10))
    }
    return keys
  }
  if (periode === 'bulan') {
    for (let i = JUMLAH_BUCKET.bulan - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - i, 1))
      keys.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`)
    }
    return keys
  }
  if (periode === 'kuartal') {
    const total = end.getUTCFullYear() * 4 + Math.floor(end.getUTCMonth() / 3)
    for (let i = JUMLAH_BUCKET.kuartal - 1; i >= 0; i--) {
      const t = total - i
      keys.push(`${Math.floor(t / 4)}-Q${(t % 4) + 1}`)
    }
    return keys
  }
  const tahun = end.getUTCFullYear()
  for (let i = JUMLAH_BUCKET.tahun - 1; i >= 0; i--) keys.push(String(tahun - i))
  return keys
}

export function kunciPeriode(iso: string | null | undefined, periode: Periode): string {
  const t = tanggal(iso)
  if (!t) return ''
  if (periode === 'hari') return t
  if (periode === 'bulan') return t.slice(0, 7)
  if (periode === 'tahun') return t.slice(0, 4)
  return `${t.slice(0, 4)}-Q${Math.floor((Number(t.slice(5, 7)) - 1) / 3) + 1}`
}

export function labelBucket(key: string, periode: Periode): { label: string; judul: string } {
  if (periode === 'hari') {
    const d = new Date(`${key}T00:00:00Z`)
    return {
      label: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
      judul: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
    }
  }
  if (periode === 'bulan') {
    const d = new Date(`${key}-01T00:00:00Z`)
    return {
      label: d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
      judul: d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    }
  }
  if (periode === 'kuartal') {
    const [y, q] = key.split('-Q')
    return { label: `Q${q} ${y.slice(2)}`, judul: `Kuartal ${q} ${y}` }
  }
  return { label: key, judul: key }
}

// Arus kas per bucket: kas masuk (pembayaran) − kas keluar (pengeluaran).
export function hitungArusKas(input: {
  pembayaran: PembayaranKasRow[]
  expenses: ExpenseRow[]
  lokasiOrder: Record<string, string | null>
  cabang: string
  periode: Periode
  akhir: string
}): ArusKasBucket[] {
  const { pembayaran, expenses, lokasiOrder, cabang, periode, akhir } = input
  const buckets = daftarBucket(periode, akhir)
  const per = new Map(buckets.map((k) => [k, { masuk: 0, keluar: 0 }]))

  for (const p of pembayaran) {
    if (p.jenis_transaksi !== 'PAYMENT') continue
    if (!p.status_payment || !STATUS_KAS_MASUK.has(p.status_payment)) continue
    if (cabang && lokasiOrder[p.order_id] !== cabang) continue
    const cur = per.get(kunciPeriode(p.paid_at ?? p.created_at, periode))
    if (cur) cur.masuk += num(p.total_bayar)
  }

  for (const e of expenses) {
    if (cabang && e.id_lokasi !== cabang) continue
    const cur = per.get(kunciPeriode(e.tanggal_pengeluaran, periode))
    if (cur) cur.keluar += num(e.amount)
  }

  return buckets.map((key) => {
    const v = per.get(key) ?? { masuk: 0, keluar: 0 }
    return { key, ...labelBucket(key, periode), masuk: v.masuk, keluar: v.keluar, bersih: v.masuk - v.keluar }
  })
}

export type TagihanRow = Pick<BranchDetailRow, 'id_pesanan' | 'sisa_bayar' | 'tanggal_kirim'>

export type TagihanRingkas = {
  belumCount: number
  belumNominal: number
  tempoCount: number
  tempoNominal: number
}

export type TagihanOrder = {
  id_pesanan: number
  id_lokasi: string
  nama_customer: string | null
  tanggal_transaksi: string | null
  tanggal_kirim: string | null
  status_bayar: string | null
  sisa_bayar: number
  nominal_total: number
  status: 'Telat bayar' | 'Menunggu pembayaran'
}

type TagihanOrderRow = Pick<
  BranchDetailRow,
  | 'id_pesanan'
  | 'id_lokasi'
  | 'nama_customer'
  | 'tanggal_transaksi'
  | 'tanggal_kirim'
  | 'nominal_total'
  | 'status_bayar'
  | 'sisa_bayar'
>

// Daftar order yang masih punya sisa tagihan, satu baris per order.
export function daftarTagihanBelumDibayar(
  rows: TagihanOrderRow[],
  statusMap: Record<string, string>,
  hariIni: string,
): TagihanOrder[] {
  const perOrder = new Map<number, TagihanOrderRow>()
  for (const r of rows) {
    if (statusMap[String(r.id_pesanan)] === 'BATAL') continue
    if (!perOrder.has(r.id_pesanan)) perOrder.set(r.id_pesanan, r)
  }
  return [...perOrder.values()]
    .map((r) => {
      const tgl = r.tanggal_kirim ? tanggalWib(r.tanggal_kirim) : ''
      return {
        id_pesanan: r.id_pesanan,
        id_lokasi: r.id_lokasi,
        nama_customer: r.nama_customer,
        tanggal_transaksi: r.tanggal_transaksi,
        tanggal_kirim: r.tanggal_kirim,
        status_bayar: r.status_bayar,
        sisa_bayar: num(r.sisa_bayar),
        nominal_total: num(r.nominal_total),
        status: (tgl && tgl < hariIni ? 'Telat bayar' : 'Menunggu pembayaran') as TagihanOrder['status'],
      }
    })
    .filter((r) => r.sisa_bayar > 0)
    .sort(
      (a, b) =>
        String(a.tanggal_kirim ?? '').localeCompare(String(b.tanggal_kirim ?? '')) ||
        b.id_pesanan - a.id_pesanan,
    )
}

// Ringkasan tagihan pelanggan dari baris laporan (sudah terfilter tanggal/cabang).
// "Jatuh tempo" memakai proksi tanggal kirim (jadwal_kirim), bukan tempo pembayaran.
export function hitungTagihanBelumDibayar(
  rows: TagihanRow[],
  statusMap: Record<string, string>,
  hariIni: string,
): TagihanRingkas {
  const perOrder = new Map<number, { sisa: number; kirim: string | null }>()
  for (const r of rows) {
    if (statusMap[String(r.id_pesanan)] === 'BATAL') continue
    if (!perOrder.has(r.id_pesanan)) {
      perOrder.set(r.id_pesanan, { sisa: num(r.sisa_bayar), kirim: r.tanggal_kirim })
    }
  }
  let belumCount = 0
  let belumNominal = 0
  let tempoCount = 0
  let tempoNominal = 0
  for (const { sisa, kirim } of perOrder.values()) {
    if (sisa <= 0) continue
    belumCount += 1
    belumNominal += sisa
    const tgl = kirim ? tanggalWib(kirim) : ''
    if (tgl && tgl < hariIni) {
      tempoCount += 1
      tempoNominal += sisa
    }
  }
  return { belumCount, belumNominal, tempoCount, tempoNominal }
}

// Perubahan % vs periode lalu untuk catatan kartu KPI.
export function persen(sekarang: number, lalu: number) {
  if (lalu === 0) return { teks: 'Periode lalu Rp 0', naik: null as boolean | null }
  const p = ((sekarang - lalu) / lalu) * 100
  const naik = p >= 0
  return {
    teks: `${naik ? '↑' : '↓'} ${Math.abs(p).toLocaleString('id-ID', { maximumFractionDigits: 1 })}% dari periode lalu`,
    naik,
  }
}

export function marginPersen(nilai: number, dasar: number) {
  if (!dasar) return '—'
  return `${((nilai / dasar) * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`
}
