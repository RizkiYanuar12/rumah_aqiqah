import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listAgentMaster } from '@/lib/agent-master'
import DaftarCloser from './daftar-closer'

export default async function CloserPage() {
  const { idLokasi } = await requireRole(['cso', 'branch_manager'])
  if (!idLokasi) return <main className="mx-auto max-w-5xl"><h1 className="font-heading text-3xl font-semibold text-maroon">Data Closer</h1><p className="mt-3 text-sm text-red-700">Akun belum punya lokasi.</p></main>
  const admin = createAdminClient()
  const [{ data: lokasi }, rows] = await Promise.all([
    admin.from('lokasi').select('nama').eq('id_lokasi', idLokasi).maybeSingle(),
    listAgentMaster(admin, idLokasi),
  ])
  return <DaftarCloser rows={rows} namaLokasi={lokasi?.nama ?? idLokasi} />
}
