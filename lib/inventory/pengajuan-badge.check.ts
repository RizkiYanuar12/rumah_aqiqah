// Jalankan: node lib/inventory/pengajuan-badge.check.ts (Node 24 menjalankan TS langsung).
import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { hitungBatchDiajukan } from './pengajuan-badge.ts'

assert.equal(hitungBatchDiajukan(null), 0)
assert.equal(hitungBatchDiajukan([]), 0)
// Satu batch dihitung sekali walau banyak SKU.
assert.equal(
  hitungBatchDiajukan([
    { batch_id: 'B1', status: 'DIAJUKAN' },
    { batch_id: 'B1', status: 'DIAJUKAN' },
    { batch_id: 'B2', status: 'DIAJUKAN' },
  ]),
  2,
)
// Status selain DIAJUKAN tidak dihitung.
assert.equal(
  hitungBatchDiajukan([
    { batch_id: 'B1', status: 'DISETUJUI' },
    { batch_id: 'B2', status: 'DITOLAK' },
    { batch_id: 'B3', status: 'DIBATALKAN' },
  ]),
  0,
)
console.log('pengajuan-badge check ok')
