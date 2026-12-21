// Jalankan: node lib/hpp-types.check.ts (Node 24 menjalankan TS langsung; specifier .ts wajib).
import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { adalahJenisKambing, adalahOngkirHewan, hargaOngkirHewan, hitungHargaJualKomponen, jarakKenaOngkir, jenisHewanTampilan, jenisKambingEfektif, kmKelebihanDekorasi, pilihAksiHpp, pilihHargaHppKomponen, pilihHppBerikut, tanggalSebelum, vendorCocokItems, vendorCocokPrivilege } from './hpp-types.ts'

const grid = [
  { hpp_components_id: 'box', tipe: 'A', porsi: 40, harga_jual: 660000, berlaku_mulai: null, berlaku_sampai: null },
  { hpp_components_id: 'box', tipe: 'A', porsi: 60, harga_jual: 990000, berlaku_mulai: null, berlaku_sampai: null },
  { hpp_components_id: 'hewan', jenis: 'Betina', tipe: 'A', porsi: 40, harga_jual: 2000000, berlaku_mulai: null, berlaku_sampai: null },
  { hpp_components_id: 'hewan', jenis: 'Betina', tipe: 'B', porsi: 40, harga_jual: 2500000, berlaku_mulai: null, berlaku_sampai: null },
  { hpp_components_id: 'hewan', jenis: 'Jantan', tipe: 'A', porsi: 40, harga_jual: 3000000, berlaku_mulai: null, berlaku_sampai: null },
]
const hargaKomponen: { hpp_components_id: string; hpp_satuan: number; harga_jual: number | null; berlaku_mulai: string | null; berlaku_sampai: string | null }[] = []

// Nasi box = rate per porsi; porsi custom 50 → 16.500 × 50.
assert.deepEqual(
  hitungHargaJualKomponen({ hpp_components_id: 'box', kategori: 'NASI BOX', tipe: 'A', porsi: 50, hargaKomponen, grid, tanggal: '2026-09-01' }),
  { ok: true, harga_satuan: 16500 },
)
assert.deepEqual(
  hitungHargaJualKomponen({ hpp_components_id: 'box', kategori: 'NASIBOX', tipe: 'A', porsi: 60, hargaKomponen, grid, tanggal: '2026-09-01' }),
  { ok: true, harga_satuan: 16500 },
)
// Hewan = harga per unit, tak tergantung porsi.
assert.deepEqual(
  hitungHargaJualKomponen({ hpp_components_id: 'hewan', kategori: 'HEWAN', jenis: 'Betina', tipe: 'A', porsi: 50, hargaKomponen, grid, tanggal: '2026-09-01' }),
  { ok: true, harga_satuan: 2000000 },
)
assert.deepEqual(
  hitungHargaJualKomponen({ hpp_components_id: 'hewan', kategori: 'HEWAN', jenis: 'Jantan', tipe: 'A', porsi: 50, hargaKomponen, grid, tanggal: '2026-09-01' }),
  { ok: true, harga_satuan: 3000000 },
)
assert.deepEqual(
  hitungHargaJualKomponen({ hpp_components_id: 'hewan', kategori: 'HEWAN', tipe: 'A', porsi: 50, hargaKomponen, grid, tanggal: '2026-09-01' }),
  { ok: false, error: 'harga jual belum diset' },
)
// Varian per baris: Hewan Betina A dan Betina B dalam satu order punya harga berbeda.
assert.deepEqual(
  hitungHargaJualKomponen({ hpp_components_id: 'hewan', kategori: 'HEWAN', jenis: 'Betina', tipe: 'A', porsi: 100, hargaKomponen, grid, tanggal: '2026-09-01' }),
  { ok: true, harga_satuan: 2000000 },
)
assert.deepEqual(
  hitungHargaJualKomponen({ hpp_components_id: 'hewan', kategori: 'HEWAN', jenis: 'Betina', tipe: 'B', porsi: 100, hargaKomponen, grid, tanggal: '2026-09-01' }),
  { ok: true, harga_satuan: 2500000 },
)
// 'baby boy' adalah label anak, bukan jenis kambing: radio/pilihan user yang dipakai.
assert.equal(adalahJenisKambing('baby boy'), false)
assert.equal(adalahJenisKambing('Betina'), true)
assert.equal(jenisKambingEfektif('baby boy', 'Jantan'), 'Jantan')
assert.equal(jenisKambingEfektif('betina', 'Jantan'), 'Betina')
assert.equal(jenisKambingEfektif('baby boy', ''), '')
// Tanpa tipe tidak bisa dihitung (server menolak komponen custom ini).
assert.deepEqual(
  hitungHargaJualKomponen({ hpp_components_id: 'box', kategori: 'NASI BOX', tipe: '', porsi: 40, hargaKomponen, grid, tanggal: '2026-09-01' }),
  { ok: false, error: 'harga jual belum diset' },
)

// Nama ongkir hewan di master live vs lama — keduanya harus dikenali.
assert.equal(adalahOngkirHewan('Ongkir Hewan Aqiqah'), true)
assert.equal(adalahOngkirHewan('ongkir'), true)
assert.equal(adalahOngkirHewan('Ongkir Dekorasi'), false)

// Ongkir hewan: tepat 15 km masih gratis, di atasnya kena.
assert.equal(jarakKenaOngkir(null), false)
assert.equal(jarakKenaOngkir(15), false)
assert.equal(jarakKenaOngkir(15.5), true)

// Ongkir hewan manual: nominal > 0 menang (walau jarak gratis); kosong = tarif master bila kena.
assert.equal(hargaOngkirHewan(75000, 5, 50000), 75000)
assert.equal(hargaOngkirHewan(75000, 20, 50000), 75000)
assert.equal(hargaOngkirHewan(0, 20, 50000), 50000)
assert.equal(hargaOngkirHewan(0, 15, 50000), 0)
assert.equal(hargaOngkirHewan(null, 16, 50000), 50000)
assert.equal(hargaOngkirHewan(null, 16, 0), 0)

// Ongkir dekorasi: gratis ≤ 10 km, kelebihan km dikenai tarif per km.
assert.equal(kmKelebihanDekorasi(null), null)
assert.equal(kmKelebihanDekorasi(8), null)
assert.equal(kmKelebihanDekorasi(10), null)
assert.equal(kmKelebihanDekorasi(10.5), 0.5)
assert.equal(kmKelebihanDekorasi(12), 2)

// Periode HPP: aritmetika tanggal dan keputusan simpan agar tidak menabrak EXCLUDE.
assert.equal(tanggalSebelum('2026-12-08'), '2026-12-07')
assert.equal(tanggalSebelum('2026-01-01'), '2025-12-31')

const periode = (id: string, m: string | null, s: string | null) => ({ id, berlaku_mulai: m, berlaku_sampai: s })
assert.deepEqual(pilihAksiHpp([], '2026-12-08'), { aksi: 'insert' })
// Baris belum berlaku (mulai besok) -> timpa & geser ke hari ini, bukan insert yang overlap.
assert.deepEqual(pilihAksiHpp([periode('a', '2026-12-09', null)], '2026-12-08'), { aksi: 'update', id: 'a', potong: [] })
// Baris sudah aktif -> tutup di X-1 lalu insert periode baru.
assert.deepEqual(pilihAksiHpp([periode('a', '2026-11-01', null)], '2026-12-08'), { aksi: 'tutup-insert', tutupId: 'a', tutupSampai: '2026-12-07' })
// Riwayat tertutup beririsan dengan periode baru -> pangkas riwayatnya.
assert.deepEqual(
  pilihAksiHpp([periode('lama', '2026-11-01', '2026-12-08'), periode('baru', '2026-12-09', null)], '2026-12-08'),
  { aksi: 'update', id: 'baru', potong: ['lama'] },
)
// Tanpa open-ended, tapi ada baris tepat di X -> update baris itu.
assert.deepEqual(pilihAksiHpp([periode('a', '2026-12-08', '2026-12-10')], '2026-12-08'), { aksi: 'update', id: 'a', potong: [] })

// HPP komponen: unit mengabaikan tipe paket; non-unit tetap memfilter varian.
const hppRows = [
  { hpp_components_id: 'dek', jenis: '', tipe: '', hpp_satuan: 300000, harga_jual: 500000, berlaku_mulai: '2026-12-09', berlaku_sampai: null },
  { hpp_components_id: 'hew', jenis: 'Betina', tipe: 'A', hpp_satuan: 850000, harga_jual: null, berlaku_mulai: '2026-12-01', berlaku_sampai: null },
]
assert.equal(pilihHargaHppKomponen(hppRows, 'dek', '2026-12-10', 'DEKORASI', '', 'B'), 300000)
assert.equal(pilihHargaHppKomponen(hppRows, 'hew', '2026-12-05', 'HEWAN', 'Betina', 'A'), 850000)
assert.equal(pilihHargaHppKomponen(hppRows, 'hew', '2026-12-05', 'HEWAN', 'Betina', 'B'), 0)
// Belum berlaku: tidak aktif hari ini, tapi baris berikut terdeteksi untuk ditampilkan.
assert.deepEqual(pilihHppBerikut(hppRows, 'dek', '2026-12-08', 'DEKORASI', '', 'B'), { hpp_satuan: 300000, berlaku_mulai: '2026-12-09' })
assert.equal(pilihHppBerikut(hppRows, 'dek', '2026-12-10', 'DEKORASI'), null)

// Tampilan jenis HEWAN: paket hanya dipakai bila betina/jantan; selain itu fallback.
assert.equal(jenisHewanTampilan('jantan', hppRows, 'hew'), 'jantan')
assert.equal(jenisHewanTampilan('baby boy', hppRows, 'hew'), 'Betina')
assert.equal(jenisHewanTampilan(null, [{ ...hppRows[0], hpp_components_id: 'x', jenis: 'Jantan' }], 'x'), 'Jantan')
assert.equal(jenisHewanTampilan(null, [], 'x'), 'Betina')

// Vendor PO: privilege item wajib; add-on umum boleh vendor multi-privilege asal ada non-khusus.
const khusus = new Set(['HEWAN', 'PENGANTARAN'])
assert.equal(vendorCocokPrivilege(['PENGANTARAN'], 'PENGANTARAN', khusus), true)
assert.equal(vendorCocokPrivilege(['SNACK'], 'PENGANTARAN', khusus), false)
assert.equal(vendorCocokPrivilege(['SNACK'], null, khusus), true)
assert.equal(vendorCocokPrivilege(['SNACK', 'PENGANTARAN'], null, khusus), true)
assert.equal(vendorCocokPrivilege(['HEWAN'], null, khusus), false)

const butuh = new Set(['PENGANTARAN'])
assert.equal(vendorCocokItems(['SNACK', 'PENGANTARAN'], butuh, true, khusus), true)
assert.equal(vendorCocokItems(['PENGANTARAN'], butuh, true, khusus), false)
assert.equal(vendorCocokItems(['SNACK'], butuh, true, khusus), false)
assert.equal(vendorCocokItems(['SNACK'], new Set(), true, khusus), true)
assert.equal(vendorCocokItems(['HEWAN'], new Set(), true, khusus), false)

console.log('hpp-types self-check ok')
