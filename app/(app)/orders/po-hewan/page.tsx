import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listPo } from '@/lib/po'
import DaftarPo from '../_components/daftar-po'

export default async function PoHewanPage() {
  await requireRole(['cso', 'branch_manager'])
  const rows = await listPo('hewan', createAdminClient())
  return <DaftarPo rows={rows} jenis="hewan" />
}
