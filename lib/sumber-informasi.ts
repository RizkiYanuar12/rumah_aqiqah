import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { KemitraanOpt, SumberInformasiOpt } from './closing'

export async function listSumberInformasi(admin: SupabaseClient): Promise<SumberInformasiOpt[]> {
  const { data, error } = await admin
    .from('sic_mappings')
    .select('id,sumber_informasi,kategori_sic')
    .eq('is_active', true)
    .order('sumber_informasi')
  if (error) throw new Error(error.message)
  return (data ?? []) as SumberInformasiOpt[]
}

export async function listKemitraan(admin: SupabaseClient): Promise<KemitraanOpt[]> {
  const { data, error } = await admin
    .from('kemitraan')
    .select('id,id_sumber_informasi,kode,nama')
    .eq('is_active', true)
    .order('nama')
  if (error) throw new Error(error.message)
  return (data ?? []) as KemitraanOpt[]
}

export async function resolveSumberInformasi(
  admin: SupabaseClient,
  idSumber: string,
  sumberKemitraan: string | null,
): Promise<{ ok: true; sumberKemitraan: string | null } | { ok: false; error: string }> {
  const { data, error } = await admin
    .from('sic_mappings')
    .select('id,kemitraan(id)')
    .eq('id', idSumber)
    .eq('is_active', true)
    .maybeSingle()
  if (error || !data) return { ok: false, error: 'Sumber informasi tidak valid' }

  const detailIds = ((data.kemitraan ?? []) as { id: string }[]).map((k) => k.id)
  if (detailIds.length && !sumberKemitraan) return { ok: false, error: 'Detail kemitraan wajib dipilih' }
  if (sumberKemitraan && !detailIds.includes(sumberKemitraan)) {
    return { ok: false, error: 'Detail kemitraan tidak valid' }
  }
  return { ok: true, sumberKemitraan: sumberKemitraan ?? null }
}
