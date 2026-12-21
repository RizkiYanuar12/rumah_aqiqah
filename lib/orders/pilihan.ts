// Rute B: ganti baris komposisi sesuai pilihan user (grup alternatif → id komponen).
// Pure & client-safe (tanpa server-only) supaya bisa di-assert mandiri.
// Qty dipertahankan; pilihan yang sama dengan default = no-op.
// Semua pelanggaran → error generik (input dari client).

// jenis/tipe opsional: hanya diisi baris custom (varian per baris).
export type KomposisiRow = { hpp_components_id: string; qty: number; jenis?: string; tipe?: string }

export function terapkanPilihan(
  komposisi: KomposisiRow[],
  members: { id: string; alternatif_grup: string | null }[],
  pilihan: string[],
): { ok: true; komposisi: KomposisiRow[] } | { ok: false; error: string } {
  const byId = new Map(members.map((m) => [m.id, m]))
  const swaps = new Map<string, string>()
  const seenGrup = new Set<string>()
  for (const id of pilihan) {
    const m = byId.get(id)
    if (!m || !m.alternatif_grup) return { ok: false, error: 'Pilihan komponen tidak valid' }
    if (seenGrup.has(m.alternatif_grup)) return { ok: false, error: 'Pilihan komponen tidak valid (duplikat grup)' }
    seenGrup.add(m.alternatif_grup)
    const lama = komposisi.find((k) => byId.get(k.hpp_components_id)?.alternatif_grup === m.alternatif_grup)
    if (!lama) return { ok: false, error: 'Pilihan komponen tidak valid (grup tidak cocok dengan paket)' }
    if (lama.hpp_components_id !== id) swaps.set(lama.hpp_components_id, id)
  }
  if (!swaps.size) return { ok: true, komposisi }
  return {
    ok: true,
    komposisi: komposisi.map((k) => {
      const baru = swaps.get(k.hpp_components_id)
      return baru ? { ...k, hpp_components_id: baru } : k
    }),
  }
}
