// Jalankan: node lib/po-lainnya.check.ts (Node 24 menjalankan TS langsung; specifier .ts wajib).
import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { KONFIG_PO_LAINNYA, labelPoLainnya, nomorPoLainnya } from './po-konfigurasi.ts'

assert.equal(KONFIG_PO_LAINNYA.tabel, 'po_lainnya')
assert.equal(KONFIG_PO_LAINNYA.kolomExpense, 'id_po_lainnya')
assert.equal(KONFIG_PO_LAINNYA.coa, 'Pendapatan Lain-lain')

assert.equal(nomorPoLainnya('2026-11-19', 11, 7), 'L2611190011-7')
assert.notEqual(nomorPoLainnya('2026-11-19', 11, 7), nomorPoLainnya('2026-11-19', 11, 9))

assert.equal(labelPoLainnya([{ item: 'Buah' }, { item: 'Buah' }, { item: 'Snack Box' }]), 'Buah / Snack Box')
assert.equal(labelPoLainnya([]), '')

console.log('po-lainnya self-check ok')
