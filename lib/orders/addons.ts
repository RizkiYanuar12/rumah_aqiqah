import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

export const ADDON_KATEGORI = 'Additional & Upgrade'

export type AdditionalUpgradeRow = {
  id: string
  nama_produk: string
  harga_jual: number
  hpp: number
  is_active: boolean
  lokasi: string
  deskripsi: string | null
  deleted_at: string | null
}

// Sumber tunggal add-on (barang vendor) untuk form order + validasi server.
// activeOnly=true → hanya add-on aktif & belum diarsipkan (form closing).
// activeOnly=false → semua baris cabang, termasuk nonaktif/arsip, agar order
// lama tetap bisa diedit walau add-on-nya sudah dinonaktifkan/diarsipkan.
export async function listAdditionalUpgrade(
  admin: SupabaseClient,
  activeOnly = true,
  lokasi?: string,
): Promise<AdditionalUpgradeRow[]> {
  let q = admin
    .from('additional_upgrade')
    .select('id,nama_produk,harga_jual,hpp,is_active,lokasi,deskripsi,deleted_at')
    .order('nama_produk')
  if (lokasi) q = q.eq('lokasi', lokasi)
  if (activeOnly) q = q.eq('is_active', true).is('deleted_at', null)

  const { data } = await q
  return (data ?? []).map((a) => ({
    id: a.id,
    nama_produk: a.nama_produk,
    harga_jual: Number(a.harga_jual),
    hpp: Number(a.hpp),
    is_active: Boolean(a.is_active),
    lokasi: String(a.lokasi ?? ''),
    deskripsi: a.deskripsi ?? null,
    deleted_at: a.deleted_at ?? null,
  }))
}
