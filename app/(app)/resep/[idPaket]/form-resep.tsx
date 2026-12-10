'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Boxes, Trash2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { fmtNum } from '@/lib/utils/format'
import { KIND_LABEL, PILL_STOCK, statusStock } from '../../inventory/_components/status-stock'
import type { ResepPaket, ResepRow } from '@/lib/resep-types'
import CariBahan from '../_components/cari-bahan'

async function kirim(method: string, body: object): Promise<void> {
  const res = await fetch('/api/resep', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const j = await res.json().catch(() => null)
    throw new Error(j?.error ?? `Gagal (${res.status})`)
  }
}

const LABEL_BASIS: Record<string, string> = { PORSI: 'Per porsi', ANAK: 'Per anak', PAKET: 'Per paket' }

function BarisResep({
  idPaket,
  r,
  onDone,
}: {
  idPaket: string
  r: ResepRow
  onDone: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const hapus = async () => {
    if (!confirm(`Hapus ${r.sku} dari resep?`)) return
    setBusy(true)
    setErr('')
    try {
      await kirim('DELETE', { id_paket: idPaket, sku: r.sku })
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setBusy(false)
    }
  }

  const kind = statusStock({ stock: r.stock, is_low: null })
  return (
    <tr className="border-b last:border-0 hover:bg-muted/20">
      <td className="px-4 py-3 text-sm text-muted-foreground break-all">{r.sku}</td>
      <td className="px-4 py-3 font-medium">{r.nama_barang}</td>
      <td className="px-4 py-3">
        <span className="inline-flex rounded-md border bg-muted/40 px-2 py-0.5 text-xs text-muted-foreground">
          {LABEL_BASIS[r.basis] ?? 'Per porsi'}
        </span>
      </td>
      <td className="px-4 py-3 text-muted-foreground">{r.satuan ?? '—'}</td>
      <td className="px-4 py-3 text-right tabular-nums">{fmtNum(r.stock)}</td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${PILL_STOCK[kind]}`}
        >
          {KIND_LABEL[kind]}
        </span>
      </td>
      <td className="px-4 py-3 text-right">
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={hapus}
            aria-label={`Hapus ${r.nama_barang} dari resep`}
            className="inline-flex h-9 items-center rounded-lg border border-red-500 px-3 text-[15px] text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
            Hapus
          </button>
        </div>
        {err && <p className="mt-1 text-sm text-red-600">{err}</p>}
      </td>
    </tr>
  )
}

export default function FormResep({
  group,
  lokasi,
}: {
  group: ResepPaket
  lokasi?: string
}) {
  const router = useRouter()
  const segar = () => router.refresh()

  return (
    <Card className="py-0">
      <CardContent className="p-0">
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emas/15 text-[#a67c00]">
              <Boxes className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="text-base font-semibold">Penjelasan Inventory</h2>
              <p className="text-sm text-muted-foreground">
                Ubah komposisi resep yang dipakai saat pesanan dibuat dan dipotong otomatis dari
                gudang cabang.
              </p>
            </div>
          </div>
          <span className="rounded-full border bg-muted/30 px-3 py-1 text-xs font-medium text-muted-foreground">
            Total {group.rows.length} item terdaftar
          </span>
        </div>

        {group.rows.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-[15px] tabular-nums">
              <thead>
                <tr className="border-y bg-muted/30 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Nama barang</th>
                  <th className="px-4 py-3 font-medium">Keluar per</th>
                  <th className="px-4 py-3 font-medium">Satuan</th>
                  <th className="px-4 py-3 text-right font-medium">Stok lokasi</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {group.rows.map((r) => (
                  <BarisResep
                    key={r.sku}
                    idPaket={group.id_paket}
                    r={r}
                    onDone={segar}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 px-4 py-8 text-center text-sm text-muted-foreground">
            Belum ada bahan — tambah baris pertama di bawah.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t px-5 py-4">
          <CariBahan
            lokasi={lokasi}
            label="+ Tambah Barang"
            onTambah={async (sku) => {
              await kirim('POST', { id_paket: group.id_paket, sku })
              segar()
            }}
          />
        </div>
      </CardContent>
    </Card>
  )
}
