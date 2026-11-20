import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { tanggalAcuan } from './hpp'

export type HargaPaketRow = {
  id_paket: string
  harga_jual: number | string
  berlaku_mulai: string | null
  berlaku_sampai: string | null
}

export function pilihHargaPaket(rows: HargaPaketRow[] | null, idPaket: string, tanggal: string): number | null {
  const cocok = (rows ?? [])
    .filter((r) => r.id_paket === idPaket)
    .filter((r) => (!r.berlaku_mulai || r.berlaku_mulai <= tanggal) && (!r.berlaku_sampai || r.berlaku_sampai >= tanggal))
    .sort((a, b) => String(b.berlaku_mulai ?? '').localeCompare(String(a.berlaku_mulai ?? '')))
  return cocok.length ? Number(cocok[0].harga_jual) : null
}

export async function mapHargaPaket(
  admin: SupabaseClient,
  idLokasi: string,
  idPaket: string[],
  tanggal = tanggalAcuan(),
): Promise<Map<string, number>> {
  if (!idPaket.length) return new Map()
  const { data } = await admin
    .from('harga_paket')
    .select('id_paket,harga_jual,berlaku_mulai,berlaku_sampai')
    .eq('id_lokasi', idLokasi)
    .in('id_paket', idPaket)
  return new Map(
    idPaket
      .map((id) => [id, pilihHargaPaket(data as HargaPaketRow[] | null, id, tanggal)] as const)
      .filter((x): x is readonly [string, number] => x[1] !== null),
  )
}
