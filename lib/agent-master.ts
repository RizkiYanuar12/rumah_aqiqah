import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'

export const PERAN_CLOSER = ['Agen', 'Mitra', 'Branch Head', 'Operational Officer'] as const
export type AgentMaster = {
  id: string
  nama: string
  email: string | null
  privileges: string
  kantor: string | null
  is_active: boolean
}
type Err = { ok: false; error: string; status: number }
type Result = { ok: true } | Err
type Baru = { ok: true; id: string } | Err
const gagal = (error: string, status = 400): Err => ({ ok: false, error, status })

export async function listAgentMaster(admin: SupabaseClient, kantor: string) {
  const { data, error } = await admin.from('agent').select('id,nama,email,privileges,kantor,is_active')
    .eq('kantor', kantor).order('nama')
  if (error) throw new Error(error.message)
  return (data ?? []) as AgentMaster[]
}

function validasi(input: { nama?: unknown; email?: unknown; privileges?: unknown }) {
  const nama = String(input.nama ?? '').trim()
  if (!nama) return gagal('Nama closer wajib diisi')
  const email = String(input.email ?? '').trim() || null
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return gagal('Format email tidak valid')
  const privileges = String(input.privileges ?? '').trim()
  if (!PERAN_CLOSER.includes(privileges as (typeof PERAN_CLOSER)[number])) return gagal('Peran closer tidak valid')
  return { nama, email, privileges }
}

export async function tambahAgent(admin: SupabaseClient, kantor: string | undefined, input: { nama?: unknown; email?: unknown; privileges?: unknown }): Promise<Baru> {
  if (!kantor) return gagal('Akun belum punya lokasi')
  const v = validasi(input); if ('ok' in v) return v
  const { data, error } = await admin.from('agent').insert({ ...v, kantor, is_active: true }).select('id').maybeSingle()
  if (error) return gagal(error.message.includes('duplicate key') ? 'Closer dengan data yang sama sudah ada di cabang ini.' : error.message, 500)
  return { ok: true, id: String(data?.id) }
}

export async function ubahAgent(admin: SupabaseClient, kantor: string | undefined, id: string, input: { nama?: unknown; email?: unknown; privileges?: unknown; is_active?: unknown }): Promise<Result> {
  if (!kantor) return gagal('Akun belum punya lokasi')
  if (!/^[0-9a-f-]{36}$/i.test(id)) return gagal('Closer tidak valid')
  const { data: existing, error: findError } = await admin.from('agent').select('id,nama,email,privileges').eq('id', id).eq('kantor', kantor).maybeSingle()
  if (findError) return gagal(findError.message, 500)
  if (!existing) return gagal('Closer tidak ditemukan di cabang ini', 404)
  const v = validasi({ nama: input.nama ?? existing.nama, email: input.email !== undefined ? input.email : existing.email, privileges: input.privileges ?? existing.privileges })
  if ('ok' in v) return v
  const update: Record<string, unknown> = { ...v }
  if (typeof input.is_active === 'boolean') update.is_active = input.is_active
  const { data, error } = await admin.from('agent').update(update).eq('id', id).eq('kantor', kantor).select('id')
  if (error) return gagal(error.message, 500)
  if (!data?.length) return gagal('Closer tidak ditemukan di cabang ini', 404)
  return { ok: true }
}
