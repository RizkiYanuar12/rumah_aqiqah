import { bolehSemuaLokasi, requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listHargaJualGrid, listHppKomponen, listHppPrice, listKategoriKomponen, tanggalAcuan } from '@/lib/hpp'
import DaftarHargaJual from './daftar-harga-jual'

export default async function HargaJualPage({
  searchParams,
}: {
  searchParams?: Promise<{ lokasi?: string }>
}) {
  const { idLokasi, role } = await requireRole(['cso', 'branch_manager'])

  const admin = createAdminClient()
  const { data: daftarLokasi } = await admin
    .from('lokasi')
    .select('id_lokasi,nama')
    .order('nama')
  const boleh = bolehSemuaLokasi(role)
  const sp = (await searchParams) ?? {}
  const idAktif = boleh
    ? (daftarLokasi?.find((l) => l.id_lokasi === sp.lokasi)?.id_lokasi ?? daftarLokasi?.[0]?.id_lokasi)
    : idLokasi

  if (!idAktif) {
    return (
      <div className="w-full">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Harga Jual Komponen</h1>
        <p className="mt-3 text-sm text-red-700">
          {boleh ? 'Belum ada lokasi cabang.' : 'Akun belum punya lokasi.'}
        </p>
      </div>
    )
  }

  const [komponen, rows, hppRows, vendorRows, kategori] = await Promise.all([
    listHppKomponen(admin),
    listHargaJualGrid(admin, idAktif),
    listHppPrice(admin, idAktif),
    admin.from('vendor').select('privileges'),
    listKategoriKomponen(admin),
  ])
  const privilegePoOptions = [...new Set(
    (vendorRows.data ?? [])
      .flatMap((v) => (v.privileges as string[] | null) ?? [])
  )].sort()
  const namaLokasi = daftarLokasi?.find((l) => l.id_lokasi === idAktif)?.nama ?? idAktif

  return (
    <div className="space-y-4">
      <DaftarHargaJual
        komponen={komponen}
        rows={rows}
        hppRows={hppRows}
        kategoriLookup={kategori}
        tanggal={tanggalAcuan()}
        idLokasi={idAktif}
        namaLokasi={namaLokasi}
        privilegePoOptions={privilegePoOptions}
      />
    </div>
  )
}
