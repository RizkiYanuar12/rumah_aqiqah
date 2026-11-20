'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Download, RotateCcw } from 'lucide-react'
import { fmtDate, fmtRp } from '@/lib/utils/format'
import type { PoRow } from '@/lib/po'
import PoDokumen from '../_components/po-dokumen'

const PILL: Record<string, string> = {
  PAID: 'border-emerald-700 bg-emerald-700 text-white',
  UNPAID: 'border-emas bg-emas text-maroon',
}

export default function DaftarPo({ rows }: { rows: PoRow[] }) {
  const router = useRouter()
  const [cetak, setCetak] = useState<PoRow | null>(null)
  const [saving, setSaving] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function ubahStatus(row: PoRow, status: 'PAID' | 'UNPAID') {
    setSaving(row.id_pesanan)
    setError(null)
    const res = await fetch(`/api/orders/${row.id_pesanan}/po-masak`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    const json = await res.json().catch(() => ({}))
    setSaving(null)
    if (!res.ok) {
      setError(json?.error ?? 'Gagal mengubah status PO')
      return
    }
    router.refresh()
  }

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold text-brand">PO Masak</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Riwayat purchase order masak. Menandai lunas mencatat pengeluaran pembelian masak di cabang.
        </p>
      </header>

      {error && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {rows.length ? (
        <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full min-w-[880px] text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-left text-xs tracking-wide text-muted-foreground uppercase">
                <th className="px-4 py-3 font-semibold">No. PO</th>
                <th className="px-4 py-3 font-semibold">Tgl. Eksekusi</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Vendor</th>
                <th className="px-4 py-3 text-right font-semibold">Total Biaya</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const total = r.items.reduce((s, it) => s + Number(it.harga) * Number(it.qty), 0)
                const lunas = r.status === 'PAID'
                return (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-medium whitespace-nowrap tabular-nums">{r.no_po}</td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">{fmtDate(r.tgl_eksekusi)}</td>
                    <td className="px-4 py-3">{r.nama_customer ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className="block">{r.nama_vendor}</span>
                      {r.rekening && <span className="block text-xs text-muted-foreground">{r.rekening}</span>}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">{fmtRp(total)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${PILL[r.status] ?? ''}`}
                      >
                        {lunas ? 'Lunas' : 'Belum dibayar'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setCetak(r)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-input px-2.5 text-[13px] font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                        >
                          <Download className="size-4" aria-hidden />
                          Cetak
                        </button>
                        <button
                          type="button"
                          disabled={saving === r.id_pesanan}
                          onClick={() => ubahStatus(r, lunas ? 'UNPAID' : 'PAID')}
                          className={`inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-[13px] font-semibold focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50 ${
                            lunas
                              ? 'border border-input text-maroon hover:bg-muted'
                              : 'bg-emas text-maroon hover:bg-emas-hover'
                          }`}
                        >
                          {lunas ? <RotateCcw className="size-4" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />}
                          {saving === r.id_pesanan ? 'Menyimpan…' : lunas ? 'Batal lunas' : 'Tandai lunas'}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border bg-white px-4 py-10 text-center">
          <p className="text-lg font-medium">Belum ada PO masak</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Buat PO dari tombol PO Masak pada kartu pesanan.
          </p>
        </div>
      )}

      {cetak && <PoDokumen key={cetak.id} jenis="masak" data={cetak} onClose={() => setCetak(null)} />}
    </div>
  )
}
