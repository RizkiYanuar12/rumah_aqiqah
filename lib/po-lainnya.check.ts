// Jalankan: node lib/po-lainnya.check.ts (Node 24 menjalankan TS langsung; specifier .ts wajib).
import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { KONFIG_PO_LAINNYA, hargaPoEfektif, labelPoLainnya, nomorPoLainnya, tanpaItemPo } from './po-konfigurasi.ts'

assert.equal(KONFIG_PO_LAINNYA.tabel, 'po_lainnya')
assert.equal(KONFIG_PO_LAINNYA.kolomExpense, 'id_po_lainnya')
assert.equal(KONFIG_PO_LAINNYA.coa, 'Pendapatan Lain-lain')

assert.equal(nomorPoLainnya('2026-11-19', 11, 7), 'L2611190011-7')
assert.notEqual(nomorPoLainnya('2026-11-19', 11, 7), nomorPoLainnya('2026-11-19', 11, 9))

assert.equal(labelPoLainnya([{ item: 'Buah' }, { item: 'Buah' }, { item: 'Snack Box' }]), 'Buah / Snack Box')
assert.equal(labelPoLainnya([]), '')

// Harga manual > 0 menang; nilai kosong/0/NaN jatuh ke harga master.
assert.equal(hargaPoEfektif(2000, 3500), 3500)
assert.equal(hargaPoEfektif(2000, 0), 2000)
assert.equal(hargaPoEfektif(2000, ''), 2000)
assert.equal(hargaPoEfektif(2000, 'abc'), 2000)

// Pindah item: yang dipilih keluar dari PO lama, sisanya (termasuk tanpa id) tetap.
const sisa = tanpaItemPo(
  [{ id_baris: 'x', item: 'A' }, { id_baris: 'y', item: 'B' }, { item: 'C' }],
  new Set(['x']),
)
assert.deepEqual(sisa.map((it) => it.item), ['B', 'C'])

console.log('po-lainnya self-check ok')
