import type { HargaJualGridRow, HppKomponenOpt, HppPriceView } from '@/lib/hpp-types'

export type GridRow = HargaJualGridRow

export const normKategori = (k: string) => k.toUpperCase().replace(/[^A-Z]/g, '')
export const KATEGORI_UNIT = new Set(['ONGKIR', 'DEKORASI', 'FOTOGRAFER'])
export const kunciVarian = (jenis: string, tipe: string) => `${jenis}|${tipe}`
export const kunciHppVarian = (id: string, jenis: string, tipe: string) => `${id}|${jenis}|${tipe}`
export const keyBaris = (r: GridRow) =>
  `${r.hpp_components_id}|${String(r.jenis ?? '')}|${r.tipe}|${r.porsi}|${r.berlaku_mulai ?? ''}`

export function buatCsvHargaJual(
  grup: Array<{ k: HppKomponenOpt; baris: GridRow[]; hpp?: HppPriceView }>,
  hppByVarian: Map<string, number>,
): string {
  const data: string[][] = [
    ['Komponen', 'Kategori', 'Jenis', 'HPP satuan', 'Tipe', 'Porsi', 'Harga jual', 'Berlaku mulai', 'Berlaku s.d.'],
  ]
  for (const g of grup) {
    for (const r of g.baris) {
      data.push([
        g.k.nama_komponen,
        g.k.kategori,
        String(r.jenis ?? ''),
        String(hppByVarian.get(kunciHppVarian(g.k.id, String(r.jenis ?? ''), String(r.tipe ?? ''))) ?? g.hpp?.hpp_satuan ?? ''),
        r.tipe,
        String(r.porsi),
        String(r.harga_jual),
        r.berlaku_mulai ?? '',
        r.berlaku_sampai ?? '',
      ])
    }
  }
  return data.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\r\n')
}

export async function kirim(url: string, method: string, body: object): Promise<void> {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const j = await res.json().catch(() => null)
    throw new Error(j?.error ?? `Gagal (${res.status})`)
  }
}

export function barisMasterAktif(rows: HppPriceView[], id: string, tanggal: string): HppPriceView | undefined {
  return rows
    .filter((r) => r.hpp_components_id === id)
    .filter((r) => (!r.berlaku_mulai || r.berlaku_mulai <= tanggal) && (!r.berlaku_sampai || r.berlaku_sampai >= tanggal))
    .sort((a, b) => String(b.berlaku_mulai ?? '').localeCompare(String(a.berlaku_mulai ?? '')))[0]
}

// Baris terdekat yang belum berlaku (mulai setelah tanggal acuan), untuk ditampilkan
// sebagai "belum berlaku" alih-alih dianggap kosong.
export function barisMasterBerikut(rows: HppPriceView[], id: string, tanggal: string): HppPriceView | undefined {
  return rows
    .filter((r) => r.hpp_components_id === id)
    .filter((r) => !!r.berlaku_mulai && r.berlaku_mulai > tanggal)
    .sort((a, b) => String(a.berlaku_mulai ?? '').localeCompare(String(b.berlaku_mulai ?? '')))[0]
}

export function barisHppVarianAktif(
  rows: HppPriceView[],
  id: string,
  jenis: string,
  tipe: string,
  tanggal: string,
): HppPriceView | undefined {
  return rows
    .filter((r) => r.hpp_components_id === id)
    .filter((r) => String(r.jenis ?? '') === jenis && String(r.tipe ?? '') === tipe)
    .filter((r) => (!r.berlaku_mulai || r.berlaku_mulai <= tanggal) && (!r.berlaku_sampai || r.berlaku_sampai >= tanggal))
    .sort((a, b) => String(b.berlaku_mulai ?? '').localeCompare(String(a.berlaku_mulai ?? '')))[0]
}

export function komponenTanpaHarga(g: {
  k: HppKomponenOpt
  baris: GridRow[]
  hpp?: HppPriceView
  hppBerikut?: HppPriceView
}): boolean {
  if (KATEGORI_UNIT.has(normKategori(g.k.kategori))) {
    return (g.hpp?.harga_jual ?? g.hppBerikut?.harga_jual ?? null) == null
  }
  return g.baris.length === 0
}
