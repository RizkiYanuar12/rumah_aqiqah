import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listAdditionalUpgrade } from '@/lib/orders/addons'
import DaftarAddon from './daftar-addon'

export default async function AddonPage() {
  const { idLokasi } = await requireRole(['cso', 'branch_manager'])

  if (!idLokasi) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">Resep</p>
        <h1 className="mt-1 font-heading text-4xl font-semibold tracking-[-0.03em] text-maroon">Add-on &amp; Upgrade</h1>
        <p className="mt-3 text-sm text-red-700">Akun belum punya lokasi.</p>
      </div>
    )
  }

  const admin = createAdminClient()
  const [rows, { data: lokasi }] = await Promise.all([
    listAdditionalUpgrade(admin, false, idLokasi),
    admin.from('lokasi').select('nama').eq('id_lokasi', idLokasi).maybeSingle(),
  ])

  return (
    <div className="space-y-4">
      <DaftarAddon rows={rows} namaLokasi={lokasi?.nama ?? idLokasi} />
    </div>
  )
}
