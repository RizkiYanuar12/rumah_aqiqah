import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listPo } from '@/lib/po'
import DaftarPo from '../_components/daftar-po'

export default async function PoMasakPage() {
  await requireRole(['cso', 'branch_manager'])
  const rows = await listPo('masak', createAdminClient())
  return <DaftarPo rows={rows} jenis="masak" />
}
