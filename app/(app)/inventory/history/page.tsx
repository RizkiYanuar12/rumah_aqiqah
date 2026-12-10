import { requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import DaftarPengajuan, { type PengajuanRow } from './daftar-pengajuan'
import { type EkspedisiOpt } from '@/lib/inventory/ekspedisi'

export default async function PengajuanPage({
  searchParams,
}: {
  searchParams: Promise<{ batch?: string }>
}) {
  const { role, idLokasi } = await requireRole(['cso', 'branch_manager', 'inventory'])
  const { batch } = await searchParams
  const admin = createAdminClient()

  let q = admin
    .from('pengajuan')
    .select('batch_id,batch_date,id_lokasi,status,created_at,sku,qty,qty_disetujui,qty_dikirim,qty_diterima,nama_barang,alasan_tolak,ditolak_oleh,ditolak_at')
    .order('created_at', { ascending: false })
    .limit(200)
  if (role === 'cso' || role === 'branch_manager') {
    if (!idLokasi) {
      return (
        <div className="mx-auto w-full max-w-[1600px]">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">Inventory</p>
          <h1 className="mt-1 font-heading text-4xl font-semibold tracking-[-0.03em] text-maroon">
            History Pengajuan
          </h1>
          <span aria-hidden className="mt-2 block h-1 w-12 rounded-full bg-linear-to-r from-brand to-emas" />
          <p className="mt-3 text-sm text-red-700">Akun belum punya lokasi.</p>
        </div>
      )
    }
    q = q.eq('id_lokasi', idLokasi)
  }
  q = q.neq('status', 'DIBATALKAN')
  const { data, error } = await q
  if (error) {
    return (
      <div className="mx-auto w-full max-w-[1600px]">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">Inventory</p>
        <h1 className="mt-1 font-heading text-4xl font-semibold tracking-[-0.03em] text-maroon">
          {role === 'inventory' ? 'Pengajuan Restock' : 'History Pengajuan'}
        </h1>
        <span aria-hidden className="mt-2 block h-1 w-12 rounded-full bg-linear-to-r from-brand to-emas" />
        <p className="mt-3 text-sm text-red-700">Gagal memuat pengajuan: {error.message}</p>
      </div>
    )
  }

  const { data: daftarLokasi } = await admin.from('lokasi').select('id_lokasi,nama')
  const namaLokasi = new Map(
    ((daftarLokasi ?? []) as { id_lokasi: string; nama: string }[]).map((l) => [l.id_lokasi, l.nama]),
  )

  const rows: PengajuanRow[] = ((data ?? []) as {
    batch_id: string
    batch_date: string
    id_lokasi: string
    status: string
    created_at: string
    sku: string
    qty: number
    qty_disetujui: number | null
    qty_dikirim: number | null
    qty_diterima: number | null
    nama_barang: string | null
    alasan_tolak: string | null
    ditolak_oleh: string | null
    ditolak_at: string | null
  }[]).map((r) => ({
    ...r,
    qty_disetujui: Number(r.qty_disetujui ?? 0),
    qty_dikirim: Number(r.qty_dikirim ?? 0),
    qty_diterima: Number(r.qty_diterima ?? 0),
    nama_lokasi: namaLokasi.get(r.id_lokasi) ?? r.id_lokasi,
    nama_penolak: null,
  }))

  const idsPenolak = [...new Set(rows.map((r) => r.ditolak_oleh).filter((v): v is string => Boolean(v)))]
  const namaPenolak = new Map<string, string>()
  await Promise.all(
    idsPenolak.map(async (id) => {
      const { data: authUser } = await admin.auth.admin.getUserById(id)
      if (authUser?.user) namaPenolak.set(id, authUser.user.user_metadata?.display_name ?? id.slice(0, 8))
    }),
  )
  for (const r of rows) {
    r.nama_penolak = r.ditolak_oleh
      ? (namaPenolak.get(r.ditolak_oleh) ?? r.ditolak_oleh.slice(0, 8))
      : null
  }

  const stokPusat: Record<string, number> = {}
  if (role === 'inventory') {
    const skus = [...new Set(rows.map((r) => r.sku).filter(Boolean))]
    if (skus.length) {
      const { data: st } = await admin.from('stock_lokasi').select('sku,stock').eq('id_lokasi', 'PUSAT').in('sku', skus)
      for (const s of (st ?? []) as { sku: string; stock: number }[]) stokPusat[s.sku] = Number(s.stock)
    }
  }

  const kategoriMap: Record<string, string> = {}
  const skuSemua = [...new Set(rows.map((r) => r.sku).filter(Boolean))]
  if (skuSemua.length) {
    const { data: inv } = await admin.from('inventory').select('sku,kategori').in('sku', skuSemua)
    for (const v of (inv ?? []) as { sku: string; kategori: string | null }[]) {
      kategoriMap[v.sku] = v.kategori ?? ''
    }
  }

  let daftarEkspedisi: EkspedisiOpt[] = []
  if (role === 'inventory') {
    const { data: ekspedisi } = await admin
      .from('ekspedisi')
      .select('id,nama,no_hp')
      .eq('is_active', true)
      .order('nama')
    daftarEkspedisi = (ekspedisi ?? []) as EkspedisiOpt[]
  }

  return (
    <DaftarPengajuan
      initialRows={rows as never}
      mode={role === 'inventory' ? 'pusat' : 'cabang'}
      namaLokasi={role === 'inventory' ? 'Gudang Pusat' : (namaLokasi.get(idLokasi!) ?? idLokasi!)}
      stokPusat={stokPusat}
      kategoriMap={kategoriMap}
      daftarEkspedisi={daftarEkspedisi}
      initialBatch={batch?.trim() || null}
    />
  )
}