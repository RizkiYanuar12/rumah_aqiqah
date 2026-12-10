'use client'

import { useEffect, useMemo, useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Download } from 'lucide-react'
import { hariWIB } from '@/lib/closing'
import { fmtNum } from '@/lib/utils/format'
import { inputCls } from '../_components/input-cls'
import { type MasterRow } from '../_components/form-masuk'

type StokBaris = { sku: string; stock: number }

export default function UnduhStokPusat({
  open,
  onClose,
  master,
}: {
  open: boolean
  onClose: () => void
  master: MasterRow[]
}) {
  const [bulan, setBulan] = useState(() => hariWIB(new Date()).slice(0, 7))
  const [rows, setRows] = useState<StokBaris[]>([])
  const [dimuat, setDimuat] = useState<string | null>(null)
  const [error, setError] = useState<{ bulan: string; pesan: string } | null>(null)
  const loading = open && bulan !== dimuat && error?.bulan !== bulan
  const errorAktif = error?.bulan === bulan ? error.pesan : null

  const nama = useMemo(
    () => new Map(master.map((m) => [m.sku, m.nama_barang])),
    [master],
  )

  useEffect(() => {
    if (!open || !bulan) return
    let batal = false
    fetch(`/api/inventory/pusat/stok-bulanan?bulan=${encodeURIComponent(bulan)}`)
      .then(async (res) => {
        const json = await res.json().catch(() => null)
        if (!res.ok) throw new Error(json?.error ?? 'Gagal memuat stok')
        return json as { stok?: StokBaris[] }
      })
      .then((json) => {
        if (batal) return
        setRows(json.stok ?? [])
        setError(null)
        setDimuat(bulan)
      })
      .catch((err: unknown) => {
        if (batal) return
        setRows([])
        setError({ bulan, pesan: err instanceof Error ? err.message : 'Gagal memuat stok' })
        setDimuat(bulan)
      })
    return () => {
      batal = true
    }
  }, [open, bulan])

  function unduh() {
    const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const header = ['SKU', 'Nama Barang', 'Stok']
    const isi = rows.map((r) => [r.sku, nama.get(r.sku) ?? r.sku, r.stock].map(cell))
    const csv = '\uFEFF' + [header.map(cell), ...isi].map((b) => b.join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `stok-pusat-${bulan}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 rounded-xl bg-background p-4 shadow-lg sm:p-5">
          <Dialog.Title className="text-lg font-semibold text-maroon">Unduh Stok Pusat</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            Preview stok Gudang Pusat pada akhir bulan yang dipilih, lalu unduh sebagai CSV.
          </Dialog.Description>

          <label className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">Bulan</span>
            <input
              type="month"
              value={bulan}
              onChange={(e) => setBulan(e.target.value)}
              aria-label="Pilih bulan stok"
              className={inputCls}
            />
          </label>

          {errorAktif && (
            <p role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorAktif}
            </p>
          )}

          <div className="mt-3 max-h-[50vh] overflow-auto rounded-lg border">
            {loading ? (
              <p className="px-3 py-8 text-center text-sm text-muted-foreground">Memuat…</p>
            ) : rows.length ? (
              <table className="w-full text-left text-[13px] tabular-nums">
                <thead>
                  <tr className="sticky top-0 z-10 border-b bg-muted/60 text-xs tracking-wide text-muted-foreground uppercase">
                    <th className="px-3 py-2 font-medium">SKU</th>
                    <th className="px-3 py-2 font-medium">Nama Barang</th>
                    <th className="px-3 py-2 text-right font-medium">Stok</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((r) => (
                    <tr key={r.sku} className="odd:bg-muted/20">
                      <td className="px-3 py-2">{r.sku}</td>
                      <td className="px-3 py-2">{nama.get(r.sku) ?? r.sku}</td>
                      <td className="px-3 py-2 text-right font-semibold">{fmtNum(r.stock)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                Belum ada data stok.
              </p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground tabular-nums">
              {rows.length} barang · total stok {fmtNum(rows.reduce((a, r) => a + r.stock, 0))}
            </p>
            <div className="flex gap-2">
              <Dialog.Close className="inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted">
                Batal
              </Dialog.Close>
              <button
                type="button"
                onClick={unduh}
                disabled={loading || !rows.length}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-[15px] font-bold text-white hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50"
              >
                <Download className="h-4 w-4" aria-hidden />
                Unduh CSV
              </button>
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
