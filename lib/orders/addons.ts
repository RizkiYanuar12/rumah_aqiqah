import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

export const ADDON_KATEGORI = 'Additional & Upgrade'

export type AdditionalUpgradeRow = {
  id: string
  nama_produk: string
  harga_jual: number
  hpp: number
  is_active: boolean
}

// Sumber tunggal add-on (barang vendor) untuk form order + validasi server.
export async function listAdditionalUpgrade(
  admin: SupabaseClient,
  activeOnly = true,
): Promise<AdditionalUpgradeRow[]> {
  let q = admin
    .from('additional_upgrade')
    .select('id,nama_produk,harga_jual,hpp,is_active')
    .order('nama_produk')
  if (activeOnly) q = q.eq('is_active', true)

  const { data } = await q
  return (data ?? []).map((a) => ({
    id: a.id,
    nama_produk: a.nama_produk,
    harga_jual: Number(a.harga_jual),
    hpp: Number(a.hpp),
    is_active: Boolean(a.is_active),
  }))
}
