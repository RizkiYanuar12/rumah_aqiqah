// Jalankan: node lib/inventory/pengajuan-badge.check.ts (Node 24 menjalankan TS langsung).
import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { hitungBatchDiajukan, hitungBatchDikirim, statusBatchPengajuan, statusNormPengajuan } from './pengajuan-badge.ts'

assert.equal(hitungBatchDiajukan(null), 0)
assert.equal(hitungBatchDiajukan([]), 0)
assert.equal(
  hitungBatchDiajukan([
    { batch_id: 'B1', status: 'DIAJUKAN', qty_disetujui: 0 },
    { batch_id: 'B1', status: 'DIAJUKAN', qty_disetujui: 0 },
    { batch_id: 'B2', status: 'DIAJUKAN', qty_disetujui: 0 },
  ]),
  2,
)
assert.equal(
  hitungBatchDiajukan([
    { batch_id: 'B1', status: 'DISETUJUI', qty_disetujui: 10 },
    { batch_id: 'B2', status: 'DITOLAK', qty_disetujui: 0 },
    { batch_id: 'B3', status: 'DIBATALKAN', qty_disetujui: 0 },
  ]),
  0,
)
assert.equal(hitungBatchDikirim(null), 0)
assert.equal(
  hitungBatchDikirim([
    { batch_id: 'B1', status: 'DIKIRIM', qty_dikirim: 50, qty_diterima: 20 },
    { batch_id: 'B1', status: 'DIKIRIM', qty_dikirim: 10, qty_diterima: 0 },
    { batch_id: 'B2', status: 'DIKIRIM', qty_dikirim: 5, qty_diterima: 0 },
    { batch_id: 'B3', status: 'DISETUJUI', qty_dikirim: 0, qty_diterima: 0 },
    { batch_id: 'B4', status: 'DITERIMA', qty_dikirim: 5, qty_diterima: 5 },
  ]),
  2,
)
assert.equal(statusNormPengajuan(' diterima sebagian '), 'DITERIMA_SEBAGIAN')
assert.equal(statusBatchPengajuan([{ status: 'DITERIMA' }, { status: 'DITOLAK' }]), 'DITERIMA_SEBAGIAN')
assert.equal(statusBatchPengajuan([{ status: 'DITERIMA' }, { status: 'DITERIMA' }]), 'DITERIMA')
assert.equal(statusBatchPengajuan([{ status: 'DITOLAK' }, { status: 'DITOLAK' }]), 'DITOLAK')
assert.equal(statusBatchPengajuan([{ status: 'DITERIMA' }, { status: 'DIKIRIM' }]), 'DIKIRIM')
assert.equal(statusBatchPengajuan([{ status: 'DISETUJUI' }, { status: 'DIAJUKAN' }]), 'DISETUJUI')
assert.equal(statusBatchPengajuan([]), 'DIBATALKAN')
console.log('pengajuan-badge check ok')
