import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { hitungNotifikasiUnik, notifikasiSejak } from './notifikasi.ts'

const rows = [
  { id: '1', txid: 'TX-1', reference_no: 'REF-1', notification_type: '0' },
  { id: '2', txid: 'TX-1', reference_no: 'REF-1', notification_type: '0' },
  { id: '3', txid: 'TX-1', reference_no: 'REF-1', notification_type: '1' },
  { id: '4', txid: null, reference_no: 'REF-2', notification_type: '0' },
  { id: '5', txid: null, reference_no: 'REF-2', notification_type: '1' },
  { id: '6', txid: null, reference_no: null, notification_type: '0' },
  { id: '7', txid: null, reference_no: null, notification_type: '0' },
]

assert.equal(hitungNotifikasiUnik(rows), 6)
assert.equal(hitungNotifikasiUnik([]), 0)
assert.equal(notifikasiSejak(new Date('2026-11-29T00:00:00Z')), '2026-11-22T00:00:00.000Z')

console.log('notifikasi self-check ok')
