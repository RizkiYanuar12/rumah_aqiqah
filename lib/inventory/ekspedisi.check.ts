// Jalankan: node lib/inventory/ekspedisi.check.ts
import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { pesanWaEkspedisi } from './ekspedisi.ts'

const pesan = pesanWaEkspedisi({
  batchId: 'BDG-RAYA-20261202-BABC12',
  tujuan: 'BDG-RAYA',
  barang: [
    { nama_barang: 'Ayam', sku: 'GDG-001', qty: 5 },
    { nama_barang: null, sku: 'GDG-002', qty: 12 },
  ],
})

assert.match(pesan, /Batch: BDG-RAYA-20261202-BABC12/)
assert.match(pesan, /Tujuan: BDG-RAYA/)
assert.match(pesan, /- Ayam: 5/)
assert.match(pesan, /- GDG-002: 12/)
console.log('ekspedisi check ok')
