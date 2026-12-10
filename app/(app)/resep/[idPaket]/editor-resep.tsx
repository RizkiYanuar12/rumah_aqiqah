'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ChevronRight, Loader2, Save } from 'lucide-react'
import type { HppKomponenOpt, HppKomposisiRow } from '@/lib/hpp-types'
import type { ResepPaket } from '@/lib/resep-types'
import FormResep from './form-resep'
import FormHpp, { kirimHpp } from './form-hpp'

const btnMarun =
  'inline-flex h-9 items-center rounded-lg bg-brand px-3 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50'

export default function EditorResep({
  group,
  komponen,
  rows,
  tanggal,
  idLokasi,
  lokasi,
}: {
  group: ResepPaket
  komponen: HppKomponenOpt[]
  rows: HppKomposisiRow[]
  tanggal: string
  idLokasi: string
  lokasi?: string
}) {
  const router = useRouter()
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.map((r) => [r.hpp_components_id, String(r.qty)])),
  )
  const [prevRows, setPrevRows] = useState(rows)
  if (prevRows !== rows) {
    setPrevRows(rows)
    setQty((lama) =>
      Object.fromEntries(
        rows.map((r) => [r.hpp_components_id, lama[r.hpp_components_id] ?? String(r.qty)]),
      ),
    )
  }
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const ubahan = rows.filter((r) => (qty[r.hpp_components_id] ?? '') !== String(r.qty))
  const kotor = ubahan.length > 0
  const qLokasi = lokasi ? `?lokasi=${encodeURIComponent(lokasi)}` : ''
  const rinci = [group.tipe && `Tipe ${group.tipe}`, group.anak, group.jenis]
    .filter(Boolean)
    .join(' - ')

  const onQty = (id: string, nilai: string) => {
    setErr('')
    setQty((s) => ({ ...s, [id]: nilai }))
  }

  const batal = () => {
    setErr('')
    setQty(Object.fromEntries(rows.map((r) => [r.hpp_components_id, String(r.qty)])))
  }

  const simpan = async () => {
    if (!kotor) return
    setBusy(true)
    setErr('')
    try {
      for (const r of ubahan) {
        const nilai = Number(qty[r.hpp_components_id])
        if (!Number.isFinite(nilai) || nilai <= 0) throw new Error('Qty harus lebih dari 0')
        await kirimHpp('PATCH', {
          id_paket: group.id_paket,
          hpp_components_id: r.hpp_components_id,
          qty: nilai,
        })
      }
      router.refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan perubahan')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="w-full space-y-4 pb-24">
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href={`/resep${qLokasi}`} className="hover:text-foreground hover:underline">
          Resep Paket
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        <span className="truncate">{group.nama_paket}</span>
        {rinci && (
          <>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            <span className="truncate">{rinci}</span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={`/resep${qLokasi}`}
          aria-label="Kembali ke semua resep"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-input hover:bg-muted"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border bg-muted/40 px-2 py-0.5 text-[10px] font-semibold tracking-widest text-brand uppercase">
              Resep Paket
            </span>
            <h1 className="truncate text-2xl font-bold tracking-tight text-foreground">
              {group.nama_paket}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${
                group.is_active
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-border bg-muted text-muted-foreground'
              }`}
            >
              <span
                aria-hidden
                className={`h-1.5 w-1.5 rounded-full ${group.is_active ? 'bg-emerald-500' : 'bg-muted-foreground'}`}
              />
              {group.is_active ? 'Aktif' : 'Nonaktif'}
            </span>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            {group.tipe && <span>Tipe {group.tipe}</span>}
            {group.anak && <span>{group.anak}</span>}
            {group.jenis && <span>{group.jenis}</span>}
            {group.porsi > 0 && <span>{group.porsi} Porsi</span>}
            <span>{group.rows.length} Komponen Bahan Baku</span>
          </p>
        </div>
      </div>

      {err && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {err}
        </p>
      )}

      <FormResep group={group} lokasi={lokasi} />
      <FormHpp
        idPaket={group.id_paket}
        idLokasi={idLokasi}
        hargaPaket={group.harga}
        komponen={komponen}
        rows={rows}
        tanggal={tanggal}
        qty={qty}
        onQty={onQty}
      />

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 backdrop-blur">
        <div className="flex w-full flex-wrap items-center justify-between gap-2 px-6 py-3">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${kotor ? 'bg-red-500' : 'bg-emerald-500'}`} />
            {kotor
              ? `Ada perubahan yang belum disimpan di resep ${group.nama_paket}${group.tipe ? ` - Tipe ${group.tipe}` : ''}`
              : 'Semua perubahan sudah tersimpan'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!kotor || busy}
              onClick={batal}
              className="inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted disabled:opacity-50"
            >
              Batal
            </button>
            <button type="button" disabled={!kotor || busy} onClick={simpan} className={btnMarun}>
              {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
              Simpan Perubahan
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
