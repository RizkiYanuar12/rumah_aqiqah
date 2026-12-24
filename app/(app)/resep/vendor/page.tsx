import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listVendorMaster } from '@/lib/vendor'
import DaftarVendor from './daftar-vendor'

export default async function VendorPage() {
  const { idLokasi } = await requireRole(['cso', 'branch_manager'])

  if (!idLokasi) {
    return (
      <div className="mx-auto w-full max-w-5xl">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">Resep</p>
        <h1 className="mt-1 font-heading text-4xl font-semibold tracking-[-0.03em] text-maroon">Data Vendor</h1>
        <p className="mt-3 text-sm text-red-700">Akun belum punya lokasi.</p>
      </div>
    )
  }

  const admin = createAdminClient()
  const [{ items, privileges }, { data: lokasi }] = await Promise.all([
    listVendorMaster(admin, idLokasi),
    admin.from('lokasi').select('nama').eq('id_lokasi', idLokasi).maybeSingle(),
  ])

  return <DaftarVendor rows={items} privileges={privileges} namaLokasi={lokasi?.nama ?? idLokasi} />
}
