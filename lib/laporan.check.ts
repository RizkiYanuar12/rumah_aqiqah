// Jalankan: node lib/laporan.check.ts (Node 24 menjalankan TS langsung; specifier .ts wajib).
import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { hitungArusKas, hitungTagihanBelumDibayar } from './laporan.ts'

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

console.log('laporan self-check ok')
