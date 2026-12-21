import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listPo, type PoRowKategori } from '@/lib/po'
import { listPoLainnya } from '@/lib/po-lainnya'
import DaftarPo from '../_components/daftar-po'

export default async function PoPage() {
  await requireRole(['cso', 'branch_manager'])
  const admin = createAdminClient()
  const [hewan, masak, lainnya] = await Promise.all([
    listPo('hewan', admin),
    listPo('masak', admin),
    listPoLainnya(admin),
  ])
  const rows: PoRowKategori[] = [
    ...hewan.map((r) => ({ ...r, jenis: 'hewan' as const })),
    ...masak.map((r) => ({ ...r, jenis: 'masak' as const })),
    ...lainnya.map((r) => ({ ...r, jenis: 'lainnya' as const })),
  ].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))

  return <DaftarPo rows={rows} />
}
