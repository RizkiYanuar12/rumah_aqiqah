import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listPergerakan } from '@/lib/inventory/pergerakan'
import DaftarPergerakan from './daftar-pergerakan'

export default async function PergerakanPage() {
  const { role, idLokasi } = await requireRole(['cso', 'branch_manager', 'inventory'])
  const transfer = role === 'inventory'

  if (!transfer && !idLokasi) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border bg-white p-6">
        <h1 className="text-lg font-semibold text-maroon">Akun belum punya lokasi</h1>
        <p className="mt-2 text-[15px] text-neutral-600">
          Hubungi administrator untuk menetapkan cabang sebelum melihat pergerakan barang.
        </p>
      </div>
    )
  }

  const rows = await listPergerakan(
    createAdminClient(),
    transfer ? null : (idLokasi as string),
    transfer,
  )
  return (
    <DaftarPergerakan
      rows={rows}
      idLokasi={idLokasi ?? 'PUSAT'}
      mode={transfer ? 'transfer' : 'lengkap'}
    />
  )
}
