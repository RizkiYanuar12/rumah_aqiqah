// Jalankan: node lib/inventory/pergerakan.check.ts
import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { kategorikan, labelStatusBayar, ringkas, transferDariPengajuan } from './pergerakan-kategori.ts'

assert.equal(kategorikan({ jenis: 'KELUAR', order_id: 13 }), 'KE_ORDER')
assert.equal(kategorikan({ jenis: 'KELUAR', id_lokasi_tujuan: 'BDG-RAYA' }), 'TRANSFER_KELUAR')
assert.equal(
  kategorikan({ jenis: 'MASUK', id_lokasi: 'BDG-RAYA', id_batch: 'BDG-RAYA-20261116-X' }),
  'DITERIMA_CABANG',
)
assert.equal(
  kategorikan({ jenis: 'MASUK', id_lokasi: 'PUSAT', id_batch: 'BDG-RAYA-20261116-X' }),
  'KEMBALI_PUSAT',
)
assert.equal(kategorikan({ jenis: 'MASUK' }), null)
assert.equal(kategorikan({ jenis: 'BATAL', order_id: 13 }), 'PEMBATALAN')
assert.equal(kategorikan({ jenis: 'KELUAR' }), 'TANPA_REFERENSI')

assert.equal(
  transferDariPengajuan({ jenis: 'KELUAR', id_lokasi_tujuan: 'BDG-RAYA', id_batch: 'B-1' }),
  true,
)
assert.equal(transferDariPengajuan({ jenis: 'MASUK', id_lokasi: 'BDG-RAYA', id_batch: 'B-1' }), true)
assert.equal(transferDariPengajuan({ jenis: 'MASUK', id_lokasi: 'PUSAT', id_batch: 'B-1' }), true)
assert.equal(transferDariPengajuan({ jenis: 'MASUK' }), false)
assert.equal(transferDariPengajuan({ jenis: 'KELUAR', order_id: 13, id_batch: 'B-1' }), false)
assert.equal(transferDariPengajuan({ jenis: 'BATAL', id_batch: 'B-1' }), true)
assert.equal(transferDariPengajuan({ jenis: 'BATAL' }), false)

assert.equal(labelStatusBayar('LUNAS'), 'Lunas')
assert.equal(labelStatusBayar('ON_PROGRESS'), 'Belum lunas')
assert.equal(labelStatusBayar('BELUM_BAYAR'), 'Belum bayar')
assert.equal(labelStatusBayar(null), '—')

const ringkasan = ringkas([
  { kategori: 'KE_ORDER', qty: 6 },
  { kategori: 'TRANSFER_KELUAR', qty: 10 },
  { kategori: 'DITERIMA_CABANG', qty: 10 },
  { kategori: 'KEMBALI_PUSAT', qty: 4 },
  { kategori: 'PEMBATALAN', qty: 2 },
  { kategori: 'TANPA_REFERENSI', qty: 1 },
  { kategori: 'TANPA_REFERENSI', qty: 1 },
])
assert.equal(ringkasan.qtyKeOrder, 6)
assert.equal(ringkasan.qtyTransferKeluar, 10)
assert.equal(ringkasan.qtyDiterimaCabang, 10)
assert.equal(ringkasan.qtyKembaliPusat, 4)
assert.equal(ringkasan.qtyPembatalan, 2)
assert.equal(ringkasan.tanpaReferensi, 2)

console.log('pergerakan self-check ok')
