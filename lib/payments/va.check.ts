import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { tXidPembayaran } from './types.ts'

assert.equal(tXidPembayaran({ raw_payload: { tXid: 'TX-RAW' }, gateway_ref: 'va:TX-REF' }), 'TX-RAW')
assert.equal(tXidPembayaran({ raw_payload: { tXid: '' }, gateway_ref: 'va:TX-REF' }), 'TX-REF')
assert.equal(tXidPembayaran({ raw_payload: null, gateway_ref: 'va:TX-REF' }), 'TX-REF')
assert.equal(tXidPembayaran({ raw_payload: { tXid: 123 }, gateway_ref: 'va:TX-REF' }), 'TX-REF')
assert.equal(tXidPembayaran({ raw_payload: null, gateway_ref: 'manual:abc' }), '')
assert.equal(tXidPembayaran({ raw_payload: {}, gateway_ref: null }), '')

console.log('va self-check ok')
