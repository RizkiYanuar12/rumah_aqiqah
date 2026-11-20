import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/auth/auth'
import FormTambahPaket from './form-tambah-paket'

export default async function TambahPaketPage() {
  await requireRole(['cso', 'branch_manager'])

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <div className="flex items-center gap-3">
        <Link
          href="/resep"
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
      <FormTambahPaket />
    </div>
  )
}
