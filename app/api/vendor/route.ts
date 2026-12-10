import { NextResponse } from 'next/server'
import { requireApiRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { KONFIG_PO, type JenisPo } from '@/lib/po-konfigurasi'

// GET /api/vendor?jenis=hewan|masak&kantor=BDG-RAYA
// kantor opsional (UI tidak memakainya); daftar vendor sesuai jenis PO.
export async function GET(req: Request) {
  const auth = await requireApiRole(['cso', 'branch_manager'])
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const url = new URL(req.url)
  const jenis = url.searchParams.get('jenis') as JenisPo | null
  if (!jenis || !(jenis in KONFIG_PO)) {
    return NextResponse.json({ error: 'Jenis PO tidak valid' }, { status: 400 })
  }

  const kantor = url.searchParams.get('kantor')?.trim()
  let q = createAdminClient()
    .from(KONFIG_PO[jenis].tabelVendor)
    .select('id,nama')
    .contains('privileges', [KONFIG_PO[jenis].privilege])
    .order('nama')
  if (kantor) q = q.eq('kantor', kantor)

  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({
    items: (data ?? []).map((r) => ({ id: Number(r.id), nama: String(r.nama ?? '') })),
  })
}
