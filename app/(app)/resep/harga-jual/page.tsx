import { bolehSemuaLokasi, requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listHargaJualGrid, listHppKomponen, listHppPrice, tanggalAcuan } from '@/lib/hpp'
import PilihLokasi from '@/components/pilih-lokasi'
import DaftarHargaJual from './daftar-harga-jual'

export default async function HargaJualPage({
  searchParams,
}: {
  searchParams?: Promise<{ lokasi?: string }>
}) {
  const { idLokasi, role } = await requireRole(['cso', 'branch_manager', 'branch_operation'])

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
      <div className="mx-auto w-full max-w-5xl">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">Resep</p>
        <h1 className="mt-1 font-heading text-4xl font-semibold tracking-[-0.03em] text-maroon">Harga Jual Komponen</h1>
        <span aria-hidden className="mt-2 block h-1 w-12 rounded-full bg-linear-to-r from-brand to-emas" />
        <p className="mt-3 text-sm text-red-700">
          {boleh ? 'Belum ada lokasi cabang.' : 'Akun belum punya lokasi.'}
        </p>
      </div>
    )
  }

  const [komponen, rows, hppRows] = await Promise.all([
    listHppKomponen(admin),
    listHargaJualGrid(admin, idAktif),
    listHppPrice(admin, idAktif),
  ])
  const namaLokasi = daftarLokasi?.find((l) => l.id_lokasi === idAktif)?.nama ?? idAktif

  return (
    <div className="mx-auto w-full max-w-5xl">
      <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">Resep</p>
      <h1 className="mt-1 font-heading text-4xl font-semibold tracking-[-0.03em] text-maroon">Harga Jual Komponen</h1>
      <span aria-hidden className="mt-2 block h-1 w-12 rounded-full bg-linear-to-r from-brand to-emas" />
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Grid harga jual per komponen untuk <span className="font-semibold text-maroon">{namaLokasi}</span> berdasarkan tipe &amp; porsi.
          Dipakai menghitung pendapatan per komponen saat closing.
        </p>
        {boleh && daftarLokasi && daftarLokasi.length > 0 ? (
          <PilihLokasi lokasi={daftarLokasi} aktif={idAktif} />
        ) : null}
      </div>

      <div className="mt-6">
        <DaftarHargaJual
          komponen={komponen}
          rows={rows}
          hppRows={hppRows}
          tanggal={tanggalAcuan()}
          namaLokasi={namaLokasi}
          idLokasi={idAktif}
        />
      </div>
    </div>
  )
}
