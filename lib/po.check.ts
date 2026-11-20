// Jalankan: node lib/po.check.ts (Node 24 menjalankan TS langsung; specifier .ts wajib).
import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { KONFIG_PO, nomorPo, totalPo } from './po-konfigurasi.ts'

assert.equal(nomorPo('2026-11-19', 11), '2611190011')
assert.equal(nomorPo('2026-11-19', 11, 'masak'), 'M2611190011')

assert.equal(
  totalPo([
    { nama_customer: null, item: 'Masak A', keterangan: null, jam_kirim: null, harga: 250000, qty: 2 },
    { nama_customer: null, item: 'Masak C', keterangan: null, jam_kirim: null, harga: 275000, qty: 1 },
  ]),
  775000,
)

assert.equal(KONFIG_PO.hewan.kolomExpense, 'id_po')
assert.equal(KONFIG_PO.hewan.coa, 'Pembelian Hewan')
assert.equal(KONFIG_PO.masak.kolomExpense, 'id_po_masak')
assert.equal(KONFIG_PO.masak.coa, 'Biaya Masak')
assert.equal(KONFIG_PO.masak.kategori, 'MASAKAN')
assert.equal(KONFIG_PO.masak.tabel, 'po_masak')

console.log('po self-check ok')
