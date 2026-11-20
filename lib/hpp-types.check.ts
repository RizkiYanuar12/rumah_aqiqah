// Jalankan: node lib/hpp-types.check.ts (Node 24 menjalankan TS langsung; specifier .ts wajib).
import assert from 'node:assert/strict'
// @ts-expect-error -- Node 24 butuh specifier .ts, tsc hanya mengizinkan lewat flag.
import { hitungHargaJualKomponen, jarakKenaOngkir, kmKelebihanDekorasi } from './hpp-types.ts'

const grid = [
  { hpp_components_id: 'box', tipe: 'A', porsi: 40, harga_jual: 660000, berlaku_mulai: null, berlaku_sampai: null },
  { hpp_components_id: 'box', tipe: 'A', porsi: 60, harga_jual: 990000, berlaku_mulai: null, berlaku_sampai: null },
  { hpp_components_id: 'hewan', tipe: 'A', porsi: 40, harga_jual: 2000000, berlaku_mulai: null, berlaku_sampai: null },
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
  hitungHargaJualKomponen({ hpp_components_id: 'hewan', kategori: 'HEWAN', tipe: 'A', porsi: 50, hargaKomponen, grid, tanggal: '2026-09-01' }),
  { ok: true, harga_satuan: 2000000 },
)
// Tanpa tipe tidak bisa dihitung (server menolak komponen custom ini).
assert.deepEqual(
  hitungHargaJualKomponen({ hpp_components_id: 'box', kategori: 'NASI BOX', tipe: '', porsi: 40, hargaKomponen, grid, tanggal: '2026-09-01' }),
  { ok: false, error: 'harga jual belum diset' },
)

// Ongkir: tepat 20 km masih gratis, di atasnya kena.
assert.equal(jarakKenaOngkir(null), false)
assert.equal(jarakKenaOngkir(20), false)
assert.equal(jarakKenaOngkir(20.5), true)

// Ongkir dekorasi: gratis ≤ 10 km, kelebihan km dikenai tarif per km.
assert.equal(kmKelebihanDekorasi(null), null)
assert.equal(kmKelebihanDekorasi(8), null)
assert.equal(kmKelebihanDekorasi(10), null)
assert.equal(kmKelebihanDekorasi(10.5), 0.5)
assert.equal(kmKelebihanDekorasi(12), 2)

console.log('hpp-types self-check ok')
