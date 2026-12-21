// Jalankan: node lib/po.check.ts (Node 24 menjalankan TS langsung; specifier .ts wajib).
import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { gabungKeteranganOlahan, KONFIG_PO, nomorPo, totalPo } from './po-konfigurasi.ts'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { jenisPoTersedia } from './hpp-types.ts'

const baris = (
  komponen: string[],
  extra: { kategori?: string; jenis_baris?: string; nama_item?: string } = {},
) => ({
  kategori: extra.kategori ?? 'PAKET',
  jenis_baris: extra.jenis_baris ?? 'PAKET',
  nama_item: extra.nama_item ?? null,
  order_line_components: komponen.map((k) => ({ kategori_komponen: k })),
})

assert.deepEqual(jenisPoTersedia([]), [])
assert.deepEqual(jenisPoTersedia([baris(['HEWAN', 'MASAKAN'])]), ['hewan', 'masak'])
assert.deepEqual(jenisPoTersedia([baris(['NASI BOX'])]), ['masak'])
assert.deepEqual(jenisPoTersedia([baris(['DEKORASI'])]), ['lainnya'])
assert.deepEqual(jenisPoTersedia([baris(['FOTOGRAFER'])]), ['lainnya'])
assert.deepEqual(jenisPoTersedia([baris(['BIDAN'])]), ['lainnya'])
assert.deepEqual(
  jenisPoTersedia([baris([], { kategori: 'Additional & Upgrade', jenis_baris: 'ADDON_NON_INVENTORY' })]),
  ['lainnya'],
)
assert.deepEqual(
  jenisPoTersedia([baris([], { kategori: 'Ongkos Kirim', jenis_baris: 'ADDON_NON_INVENTORY' })]),
  [],
)
assert.deepEqual(
  jenisPoTersedia([baris(['HEWAN', 'ONGKIR']), baris([], { kategori: 'Additional & Upgrade', jenis_baris: 'ADDON_INVENTORY' })]),
  ['hewan', 'lainnya'],
)
// Add-on olahan yang sudah jadi keterangan PO Masak tidak memunculkan PO Lainnya.
assert.deepEqual(
  jenisPoTersedia([
    baris([], {
      kategori: 'Additional & Upgrade',
      jenis_baris: 'ADDON_NON_INVENTORY',
      nama_item: 'Tambahan Tumisan',
    }),
  ]),
  [],
)
assert.deepEqual(
  jenisPoTersedia([
    baris([], {
      kategori: 'Additional & Upgrade',
      jenis_baris: 'ADDON_NON_INVENTORY',
      nama_item: 'Snack Box',
    }),
  ]),
  ['lainnya'],
)

assert.equal(nomorPo('2026-11-19', 11), '2611190011')
assert.equal(nomorPo('2026-11-19', 11, 'masak'), 'M2611190011')


assert.equal(
  totalPo([
    { nama_customer: null, item: 'Masak A', keterangan: null, tgl_penyembelihan: null, tgl_kirim: null, harga: 250000, qty: 2 },
    { nama_customer: null, item: 'Masak C', keterangan: null, tgl_penyembelihan: null, tgl_kirim: null, harga: 275000, qty: 1 },
  ]),
  775000,
)

assert.equal(gabungKeteranganOlahan([]), null)
assert.equal(
  gabungKeteranganOlahan([
    { nama_olahan: 'capcay', kategori: 'OLAHAN_TULANG_JEROAN' },
    { nama_olahan: 'tengkleng', kategori: 'OLAHAN_DAGING' },
  ]),
  'tengkleng, capcay',
)

assert.equal(KONFIG_PO.hewan.kolomExpense, 'id_po')
assert.equal(KONFIG_PO.hewan.coa, 'Pembelian Hewan')
assert.equal(KONFIG_PO.masak.kolomExpense, 'id_po_masak')
assert.equal(KONFIG_PO.masak.coa, 'Biaya Masak')
assert.equal(KONFIG_PO.masak.kategori, 'MASAKAN')
assert.equal(KONFIG_PO.masak.tabel, 'po_masak')
assert.equal(KONFIG_PO.hewan.tabelVendor, 'vendor')
assert.equal(KONFIG_PO.masak.tabelVendor, 'vendor')
assert.equal(KONFIG_PO.hewan.privilege, 'HEWAN')
assert.equal(KONFIG_PO.masak.privilege, 'MASAK')

console.log('po self-check ok')
