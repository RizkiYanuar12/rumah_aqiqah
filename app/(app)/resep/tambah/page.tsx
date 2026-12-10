import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { bolehSemuaLokasi, requireRole } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import FormTambahPaket from './form-tambah-paket'

export default async function TambahPaketPage({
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
  const lokasi = boleh
    ? (daftarLokasi?.find((l) => l.id_lokasi === sp.lokasi)?.id_lokasi ?? daftarLokasi?.[0]?.id_lokasi)
    : idLokasi
  const qLokasi = boleh && lokasi ? `?lokasi=${encodeURIComponent(lokasi)}` : ''

  if (!lokasi) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-3">
        <Link
          href="/resep"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke resep
        </Link>
        <p className="text-sm text-red-700">
          {boleh ? 'Belum ada lokasi cabang.' : 'Akun belum punya lokasi.'}
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <div className="flex items-center gap-3">
        <Link
          href={`/resep${qLokasi}`}
          aria-label="Kembali ke semua resep"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-input hover:bg-muted"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">Resep</p>
          <h1 className="mt-1 font-heading text-3xl font-semibold tracking-[-0.03em] text-maroon">
            Tambah Paket
          </h1>
          <span aria-hidden className="mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-brand to-emas" />
          <p className="mt-2 text-sm text-muted-foreground">
            Isi data paket dan bahan resepnya sekaligus dalam satu langkah.
          </p>
        </div>
      </div>
      <FormTambahPaket lokasi={lokasi} />
    </div>
  )
}
