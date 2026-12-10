import AppTopbar from '@/components/app-topbar'
import { NotifikasiProvider } from './notifikasi-provider'
import { ROUTE_ACCESS, ROUTE_LABELS } from '@/lib/auth/access'
import { bolehSemuaLokasi } from '@/lib/auth/auth'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { hitungBatchDiajukan, hitungBatchDikirim } from '@/lib/inventory/pengajuan-badge'
import { hitungNotifikasiGagal } from '@/lib/payments/notifikasi-server'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims

  if (!claims) return <>{children}</>

  const role = claims.app_metadata?.role as string | undefined
  const idLokasi = claims.app_metadata?.id_lokasi as string | undefined
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>
  const namaUser =
    (meta.display_name as string) ??
    (meta.full_name as string) ??
    (typeof claims.email === 'string' ? claims.email.split('@')[0] : undefined) ??
    'Pengguna'

  const items = (role ? ROUTE_ACCESS[role] ?? [] : []).map((href) => ({
    href,
    label:
      href === '/inventory/history' && role === 'inventory'
        ? 'Pengajuan Restock'
        : href === '/inventory/pergerakan' && role === 'inventory'
          ? 'Transfer Barang'
          : (ROUTE_LABELS[href] ?? href),
  }))

  const bolehPilihLokasi = Boolean(role && bolehSemuaLokasi(role))

  const admin = createAdminClient()
  let initialPendingCount = 0
  let initialKirimCount = 0
  let initialLowStockCount = 0
  let initialPaymentNotifCount = 0
  if (role === 'inventory') {
    const [{ data }, { count }] = await Promise.all([
      admin.from('pengajuan').select('batch_id,status,qty_disetujui,qty_dikirim,qty_diterima').neq('status', 'DIBATALKAN'),
      admin
        .from('v_stock')
        .select('id_lokasi', { count: 'exact', head: true })
        .eq('id_lokasi', 'PUSAT')
        .eq('is_low', true),
    ])
    initialPendingCount = hitungBatchDiajukan(data as { batch_id: string; status: string; qty_disetujui?: number; qty_dikirim?: number; qty_diterima?: number }[] | null)
    initialKirimCount = hitungBatchDikirim(data as { batch_id: string; status: string; qty_disetujui?: number; qty_dikirim?: number; qty_diterima?: number }[] | null)
    initialLowStockCount = count ?? 0
  }
  if ((role === 'cso' || role === 'branch_manager') && idLokasi) {
    const { data: pengajuanCabang } = await admin
      .from('pengajuan')
      .select('batch_id,status,qty_disetujui,qty_dikirim,qty_diterima')
      .eq('id_lokasi', idLokasi)
      .neq('status', 'DIBATALKAN')
    initialKirimCount = hitungBatchDikirim(pengajuanCabang as { batch_id: string; status: string; qty_disetujui?: number; qty_dikirim?: number; qty_diterima?: number }[] | null)
  }
  if (role === 'finance') {
    try {
      initialPaymentNotifCount = await hitungNotifikasiGagal()
    } catch {
      initialPaymentNotifCount = 0
    }
  }
  const { data: daftarLokasi } = await admin.from('lokasi').select('id_lokasi,nama').order('nama')
  const lokasi = daftarLokasi ?? []

  return (
    <NotifikasiProvider
      role={role}
      initialCount={initialPendingCount}
      initialKirimCount={initialKirimCount}
      initialLowStockCount={initialLowStockCount}
      initialPaymentNotifCount={initialPaymentNotifCount}
    >
      <AppTopbar
        items={items}
        role={role}
        namaUser={namaUser}
        idLokasi={idLokasi}
        lokasi={lokasi}
        bolehPilihLokasi={bolehPilihLokasi}
      />
      <main className="p-6">{children}</main>
    </NotifikasiProvider>
  )
}
