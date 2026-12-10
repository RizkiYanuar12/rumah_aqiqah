import { notFound } from 'next/navigation'
import { bolehSemuaLokasi, requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { listResep } from '@/lib/resep'
import { listHppKomponen, listHppKomposisi, tanggalAcuan } from '@/lib/hpp'
import EditorResep from './editor-resep'

export default async function ResepUbahPage({
  params,
  searchParams,
}: {
  params: Promise<{ idPaket: string }>
  searchParams?: Promise<{ lokasi?: string }>
}) {
  const { idLokasi, role } = await requireRole(['cso', 'branch_manager', 'branch_operation'])
  const { idPaket } = await params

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
        <p className="text-[11px] font-semibold tracking-[0.2em] text-[#c2185b] uppercase">Resep</p>
        <h1 className="mt-1 font-heading text-4xl font-semibold tracking-[-0.03em] text-[#4a0f30]">Edit Resep</h1>
        <span aria-hidden className="mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-[#c2185b] to-[#e8b10c]" />
        <p className="mt-2 text-sm text-red-700">
          {boleh ? 'Belum ada lokasi cabang.' : 'Akun belum punya lokasi.'}
        </p>
      </div>
    )
  }

  const groups = await listResep(admin, idAktif, true)
  const g = groups.find((x) => x.id_paket === idPaket)
  if (!g) notFound()

  const [komponenHpp, rowsHpp] = await Promise.all([
    listHppKomponen(admin),
    listHppKomposisi(admin, idPaket, idAktif),
  ])

  return (
    <EditorResep
      group={g}
      komponen={komponenHpp}
      rows={rowsHpp}
      tanggal={tanggalAcuan()}
      idLokasi={idAktif}
      lokasi={boleh ? idAktif : undefined}
    />
  )
}
