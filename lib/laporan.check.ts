// Jalankan: node lib/laporan.check.ts (Node 24 menjalankan TS langsung; specifier .ts wajib).
import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { barisPenjualanMasuk, daftarTagihanBelumDibayar, hitungArusKas, hitungTagihanBelumDibayar, marginPersen } from './laporan.ts'

const lokasiOrder = { 1: 'PUSAT', 2: 'BDG-RAYA', 3: 'PUSAT' }

// Refund/pending/invalid harus terabaikan; PAID dan PAID&PAYMENT diterima.
const pembayaran = [
  { order_id: 1, paid_at: '2026-11-18T03:00:00Z', created_at: null, total_bayar: 500000, jenis_transaksi: 'PAYMENT', status_payment: 'PAID' },
  { order_id: 2, paid_at: '2026-11-18T05:00:00Z', created_at: null, total_bayar: 300000, jenis_transaksi: 'PAYMENT', status_payment: 'PAID&PAYMENT' },
  { order_id: 1, paid_at: '2026-11-18T06:00:00Z', created_at: null, total_bayar: 999999, jenis_transaksi: 'REFUND', status_payment: 'PAID' },
  { order_id: 3, paid_at: '2026-11-19T01:00:00Z', created_at: null, total_bayar: 700000, jenis_transaksi: 'PAYMENT', status_payment: 'PENDING' },
  { order_id: 1, paid_at: null, created_at: '2026-11-17T10:00:00Z', total_bayar: 200000, jenis_transaksi: 'PAYMENT', status_payment: 'PAID' },
]
const expenses = [
  { id_lokasi: 'PUSAT', coa_id: null, tanggal_pengeluaran: '2026-11-18', amount: 400000 },
  { id_lokasi: 'BDG-RAYA', coa_id: null, tanggal_pengeluaran: '2026-11-18', amount: 100000 },
]

const arus = (args: { periode: 'hari' | 'bulan' | 'kuartal' | 'tahun'; akhir: string; cabang: string; pembayaran?: typeof pembayaran; expenses?: typeof expenses }) =>
  hitungArusKas({
    pembayaran: args.pembayaran ?? pembayaran,
    expenses: args.expenses ?? expenses,
    lokasiOrder,
    cabang: args.cabang,
    periode: args.periode,
    akhir: args.akhir,
  })
const nilai = (b: { masuk: number; keluar: number; bersih: number }) => ({
  masuk: b.masuk,
  keluar: b.keluar,
  bersih: b.bersih,
})
const bucket = (list: ReturnType<typeof arus>, key: string) => {
  const b = list.find((x) => x.key === key)
  assert.ok(b, `bucket ${key} tidak ada`)
  return b
}

// Harian: refund/pending/invalid terabaikan, PAID & PAID&PAYMENT diterima.
assert.deepEqual(nilai(bucket(arus({ periode: 'hari', akhir: '2026-11-19', cabang: '' }), '2026-11-17')), {
  masuk: 200000,
  keluar: 0,
  bersih: 200000,
})
assert.deepEqual(nilai(bucket(arus({ periode: 'hari', akhir: '2026-11-19', cabang: '' }), '2026-11-18')), {
  masuk: 800000,
  keluar: 500000,
  bersih: 300000,
})
assert.deepEqual(nilai(bucket(arus({ periode: 'hari', akhir: '2026-11-19', cabang: 'BDG-RAYA' }), '2026-11-18')), {
  masuk: 300000,
  keluar: 100000,
  bersih: 200000,
})
assert.deepEqual(
  nilai(
    bucket(
      arus({
        periode: 'hari',
        akhir: '2026-11-19',
        cabang: 'PUSAT',
        pembayaran: [],
        expenses: [{ id_lokasi: 'PUSAT', coa_id: null, tanggal_pengeluaran: '2026-11-19', amount: 150000 }],
      }),
      '2026-11-19',
    ),
  ),
  { masuk: 0, keluar: 150000, bersih: -150000 },
)

// Bucket bulanan/kuartal/tahunan menggabungkan transaksi November 2026.
assert.deepEqual(nilai(bucket(arus({ periode: 'bulan', akhir: '2026-11-30', cabang: '' }), '2026-11')), {
  masuk: 1000000,
  keluar: 500000,
  bersih: 500000,
})
assert.deepEqual(nilai(bucket(arus({ periode: 'kuartal', akhir: '2026-11-30', cabang: '' }), '2026-Q4')), {
  masuk: 1000000,
  keluar: 500000,
  bersih: 500000,
})
assert.deepEqual(nilai(bucket(arus({ periode: 'tahun', akhir: '2026-11-30', cabang: '' }), '2026')), {
  masuk: 1000000,
  keluar: 500000,
  bersih: 500000,
})

// Tagihan: BATAL diabaikan, baris komponen didedup per order, jatuh tempo = tanggal kirim lewat.
const tagihanRows = [
  { id_pesanan: 1, sisa_bayar: 100000, tanggal_kirim: '2026-11-10' },
  { id_pesanan: 1, sisa_bayar: 100000, tanggal_kirim: '2026-11-10' },
  { id_pesanan: 2, sisa_bayar: 0, tanggal_kirim: '2026-11-01' },
  { id_pesanan: 3, sisa_bayar: 50000, tanggal_kirim: '2026-11-25' },
  { id_pesanan: 4, sisa_bayar: 70000, tanggal_kirim: '2026-11-01' },
]
assert.deepEqual(
  hitungTagihanBelumDibayar(tagihanRows, { 1: 'SELESAI', 2: 'SELESAI', 3: 'DIPROSES', 4: 'BATAL' }, '2026-11-19'),
  { belumCount: 2, belumNominal: 150000, tempoCount: 1, tempoNominal: 100000 },
)

const tagihanDetail = daftarTagihanBelumDibayar(
  [
    { id_pesanan: 1, id_lokasi: 'PUSAT', nama_customer: 'A', tanggal_transaksi: '2026-11-01', tanggal_kirim: '2026-11-10', nominal_total: 200000, status_bayar: 'BELUM_BAYAR', sisa_bayar: 100000 },
    { id_pesanan: 1, id_lokasi: 'PUSAT', nama_customer: 'A', tanggal_transaksi: '2026-11-01', tanggal_kirim: '2026-11-10', nominal_total: 200000, status_bayar: 'BELUM_BAYAR', sisa_bayar: 100000 },
    { id_pesanan: 2, id_lokasi: 'BDG-RAYA', nama_customer: 'B', tanggal_transaksi: '2026-11-02', tanggal_kirim: '2026-11-25', nominal_total: 150000, status_bayar: 'BELUM_BAYAR', sisa_bayar: 50000 },
    { id_pesanan: 3, id_lokasi: 'PUSAT', nama_customer: 'C', tanggal_transaksi: '2026-11-03', tanggal_kirim: '2026-11-01', nominal_total: 100000, status_bayar: 'LUNAS', sisa_bayar: 0 },
  ],
  { 1: 'SELESAI', 2: 'DIPROSES', 3: 'SELESAI' },
  '2026-11-19',
)
assert.deepEqual(
  tagihanDetail.map((r) => [r.id_pesanan, r.status, r.sisa_bayar]),
  [
    [1, 'Telat bayar', 100000],
    [2, 'Menunggu pembayaran', 50000],
  ],
)

// Laporan penjualan: wajib LUNAS dan tanggal kirim (WIB) sudah tiba.
const masuk = (status_bayar: string | null, tanggal_kirim: string | null, hariIni = '2026-11-19') =>
  barisPenjualanMasuk({ status_bayar, tanggal_kirim }, hariIni)
assert.equal(masuk('LUNAS', '2026-11-18T17:00:00Z'), true) // 19 Nov 00:00 WIB = hari ini
assert.equal(masuk('LUNAS', '2026-11-19T17:00:00Z'), false) // besok WIB
assert.equal(masuk('LUNAS', null), false)
assert.equal(masuk('ON_PROGRESS', '2026-11-01T00:00:00Z'), false)
assert.equal(masuk('BELUM_BAYAR', '2026-11-01T00:00:00Z'), false)

assert.equal(marginPersen(250, 1000), '25%')
assert.equal(marginPersen(333, 1000), '33,3%')
assert.equal(marginPersen(-100, 1000), '-10%')
assert.equal(marginPersen(100, 0), '—')

console.log('laporan self-check ok')
