import type { AddonIn, HppOverrideIn, InventoryIn, KomponenCustomIn } from './types'

type Raw = Record<string, unknown>

const asObj = (v: unknown): Raw =>
  v !== null && typeof v === 'object' ? (v as Raw) : {}
const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const angkaAtauNull = (v: unknown): number | null =>
  v == null || v === '' ? null : Number(v)

// Bentuk payload rincian order dipakai sama oleh POST /api/closing dan PATCH /api/orders/[id].
export function parseRincianInput(src: unknown) {
  const s = asObj(src)
  return {
    addons: asArr(s.addons) as AddonIn[],
    hpp_overrides: asArr(s.hpp_overrides).map((v): HppOverrideIn => {
      const o = asObj(v)
      return { hpp_components_id: String(o.hpp_components_id ?? ''), qty: Number(o.qty ?? 0) }
    }),
    pilihan_komponen: [
      ...new Set(asArr(s.pilihan_komponen).map((v) => String(v ?? '').trim()).filter(Boolean)),
    ],
    komponen_custom: asArr(s.komponen_custom).map((v): KomponenCustomIn => {
      const o = asObj(v)
      return {
        hpp_components_id: String(o.hpp_components_id ?? '').trim(),
        qty: Number(o.qty ?? 0),
        jenis: String(o.jenis ?? '').trim(),
        tipe: String(o.tipe ?? '').trim(),
      }
    }),
    inventory: asArr(s.inventory).map((v): InventoryIn => {
      const o = asObj(v)
      return { sku: String(o.sku ?? ''), qty: Number(o.qty ?? 0), harga: Number(o.harga ?? 0) }
    }),
    porsi_custom: s.porsi_custom != null ? Number(s.porsi_custom) : undefined,
    jenis_hewan: s.jenis_hewan != null ? String(s.jenis_hewan).trim() : undefined,
    jarak_kirim_hewan: angkaAtauNull(s.jarak_kirim_hewan),
    ongkir_nominal_hewan: angkaAtauNull(s.ongkir_nominal_hewan),
    jarak_kirim_dekorasi: angkaAtauNull(s.jarak_kirim_dekorasi),
    waktu_penyembelihan:
      s.waktu_penyembelihan == null || s.waktu_penyembelihan === ''
        ? null
        : new Date(`${String(s.waktu_penyembelihan).slice(0, 10)}T12:00:00+07:00`).toISOString(),
  }
}
