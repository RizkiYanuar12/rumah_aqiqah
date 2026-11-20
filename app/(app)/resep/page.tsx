import { bolehSemuaLokasi, requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listResep } from '@/lib/resep'
import PilihLokasi from '@/components/pilih-lokasi'
import DaftarResep from './daftar-resep'

export default async function ResepPage({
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
        <h1 className="mt-1 font-heading text-4xl font-semibold tracking-[-0.03em] text-maroon">Resep Paket</h1>
        <span aria-hidden className="mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-brand to-emas" />
        <p className="mt-3 text-sm text-red-700">
          {boleh ? 'Belum ada lokasi cabang.' : 'Akun belum punya lokasi.'}
        </p>
      </div>
    )
  }

  const groups = await listResep(admin, idAktif, true)
  const namaLokasi = daftarLokasi?.find((l) => l.id_lokasi === idAktif)?.nama ?? idAktif

  return (
    <div className="space-y-4">
      {boleh && daftarLokasi && daftarLokasi.length > 0 ? (
        <div className="flex justify-end">
          <PilihLokasi lokasi={daftarLokasi} aktif={idAktif} />
        </div>
      ) : null}
      <DaftarResep
        initialGroups={groups}
        namaLokasi={namaLokasi}
        lokasi={boleh ? idAktif : undefined}
      />
    </div>
  )
}
