import 'server-only'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

// Role pusat yang boleh melihat/mengubah semua cabang (tidak terikat id_lokasi akun).
export const ROLES_SEMUA_LOKASI = ['branch_operation', 'finance']

export const bolehSemuaLokasi = (role: string) => ROLES_SEMUA_LOKASI.includes(role)

// Lokasi efektif: role pusat pilih dari body, role cabang terkunci ke sesi.
export function lokasiDari(
  auth: { role: string; idLokasi?: string },
  body: { id_lokasi?: unknown } | null,
) {
  if (bolehSemuaLokasi(auth.role)) {
    return typeof body?.id_lokasi === 'string' ? body.id_lokasi : undefined
  }
  return auth.idLokasi
}

export async function requireRole(allowed: string[]){
    const supabase = await createClient()
    const {data } = await supabase.auth.getClaims()
    const claims = data?.claims

    if(!claims) redirect ('/login')

    const role = claims.app_metadata?.role as string
    if (!role || !allowed.includes(role)) redirect('/forbidden')
    
    return {
        userId: claims.sub as string,
        role,
        idLokasi: claims.app_metadata?.id_lokasi as string | undefined,
    }
}

export async function requireApiRole(allowed: string[]){
    const supabase = await createClient()
    const {data} = await supabase.auth.getClaims()
    const claims = data?.claims

    if (!claims) return {
        error: 'Unauthorized' as const, 
        status: 401 as const
    }

    const role = claims.app_metadata?.role as string | undefined
    if (!role || !allowed.includes(role)) return { 
        error: 'Forbidden' as const,
        status: 403 as const
    }

    return {
        userId: claims.sub as string,
        role,
        idLokasi: claims.app_metadata?.id_lokasi as string | undefined,
    }
}