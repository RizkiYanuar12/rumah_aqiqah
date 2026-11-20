'use client'

import { useState } from 'react'
import { Download, X } from 'lucide-react'
import { fmtDate, fmtRp } from '@/lib/utils/format'
import type { JenisPo, PoData, PoItem } from '@/lib/po'

const LABEL: Record<JenisPo, string> = { hewan: 'Hewan', masak: 'Masak' }

const Th = ({ children, right = false }: { children: React.ReactNode; right?: boolean }) => (
  <th
    scope="col"
    className={`border border-neutral-300 bg-neutral-100 px-2 py-1 font-semibold ${right ? 'text-right' : 'text-left'}`}
  >
    {children}
  </th>
)

export default function PoDokumen({
  data,
  orderId,
  jenis = 'hewan',
  onClose,
  onSaved,
}: {
  data: PoData
  orderId?: number
  jenis?: JenisPo
  onClose: () => void
  onSaved?: () => void
}) {
  const editable = orderId != null
  const [vendor, setVendor] = useState(data.nama_vendor)
  const [rekening, setRekening] = useState(data.rekening ?? '')
  const [noPo, setNoPo] = useState(data.no_po)
  const [items] = useState<PoItem[]>(data.items)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const total = items.reduce((s, it) => s + Number(it.harga) * Number(it.qty), 0)

  async function simpan() {
    if (!editable) return
    setSaving(true)
    setError(null)
    const res = await fetch(`/api/orders/${orderId}/po-${jenis}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nama_vendor: vendor, rekening }),
    })
    const json = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) {
      setError(json?.error ?? 'Gagal menyimpan PO')
      return
    }
    setNoPo(json.po?.no_po ?? noPo)
    onSaved?.()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`PO ${LABEL[jenis]} ${noPo ?? ''}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        data-po-hewan={jenis === 'hewan' ? true : undefined}
        data-po-masak={jenis === 'masak' ? true : undefined}
        className="max-h-[92vh] w-[min(900px,95vw)] overflow-y-auto rounded-xl border bg-white text-neutral-900 shadow-2xl"
      >
        <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b bg-white px-5 py-3">
          <p className="text-sm font-semibold">PO {LABEL[jenis]}</p>
          <div className="flex flex-wrap items-center gap-2">
            {editable && (
              <button
                type="button"
                onClick={simpan}
                disabled={saving || !vendor.trim() || !items.length}
                className="inline-flex min-h-9 items-center justify-center rounded-lg border border-brand px-3 text-sm font-semibold text-brand hover:bg-brand/5 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50"
              >
                {saving ? 'Menyimpan…' : 'Simpan'}
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!noPo}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50"
            >
              <Download className="size-4" aria-hidden />
              Cetak / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup PO"
              className="inline-flex size-9 items-center justify-center rounded-lg border hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        </div>

        <div className="px-6 py-7 text-[13px] sm:px-10">
          <header className="border-b-2 border-neutral-800 pb-3 text-center">
            <p className="text-lg font-bold tracking-[0.2em] uppercase">Rumah Aqiqah</p>
            <p className="mt-1 text-[11px] text-neutral-600">
              Jl. Golf Barat Raya No.36, Sukamiskin, Kec. Arcamanik, Kota Bandung, Jawa Barat 40293
              · 0851-0354-8744
            </p>
          </header>

          <h2 className="mt-4 text-center text-sm font-bold tracking-[0.25em] uppercase">
            Purchase Order {LABEL[jenis]}
          </h2>

          <div className="mt-4 space-y-1">
            <div className="flex gap-1">
              <span className="w-16 shrink-0 text-neutral-500">No. PO</span>
              <span className="font-semibold tabular-nums">: {noPo ?? '—'}</span>
            </div>
            <div className="flex items-end gap-1">
              <span className="w-16 shrink-0 text-neutral-500">Vendor</span>
              <span className="min-w-0 flex-1 font-medium">
                :{' '}
                {editable ? (
                  <input
                    value={vendor}
                    onChange={(e) => setVendor(e.target.value)}
                    placeholder={`Nama vendor ${LABEL[jenis].toLowerCase()}`}
                    aria-label="Nama vendor"
                    className="w-full border-b border-dotted border-neutral-500 bg-transparent px-1 py-0.5 font-medium focus:outline-none"
                  />
                ) : (
                  vendor || '—'
                )}
              </span>
            </div>
            <div className="flex items-end gap-1">
              <span className="w-16 shrink-0 text-neutral-500">Rekening</span>
              <span className="min-w-0 flex-1 font-medium">
                :{' '}
                {editable ? (
                  <input
                    value={rekening}
                    onChange={(e) => setRekening(e.target.value)}
                    placeholder="Nomor rekening / bank"
                    aria-label="Rekening vendor"
                    className="w-full border-b border-dotted border-neutral-500 bg-transparent px-1 py-0.5 font-medium focus:outline-none"
                  />
                ) : (
                  rekening || '—'
                )}
              </span>
            </div>
          </div>

          <table className="mt-4 w-full border-collapse text-[12px]">
            <thead>
              <tr>
                <Th>No</Th>
                <Th>Nama Customer</Th>
                <Th>Item</Th>
                <Th>Keterangan</Th>
                <Th>Jam Kirim</Th>
                <Th right>Harga</Th>
                <Th right>Qty</Th>
                <Th right>Total</Th>
              </tr>
            </thead>
            <tbody>
              {items.length ? (
                items.map((it, i) => (
                  <tr key={i}>
                    <td className="border border-neutral-300 px-2 py-1.5 text-center tabular-nums">{i + 1}</td>
                    <td className="border border-neutral-300 px-2 py-1.5">{it.nama_customer ?? '—'}</td>
                    <td className="border border-neutral-300 px-2 py-1.5">{it.item}</td>
                    <td className="border border-neutral-300 px-2 py-1.5">{it.keterangan ?? '—'}</td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-center whitespace-nowrap tabular-nums">
                      {it.jam_kirim ?? '—'}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-right whitespace-nowrap tabular-nums">
                      {fmtRp(it.harga)}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-right tabular-nums">{it.qty}</td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-right whitespace-nowrap tabular-nums">
                      {fmtRp(Number(it.harga) * Number(it.qty))}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="border border-neutral-300 px-2 py-2 text-center text-neutral-500">
                    Order ini belum punya komponen {LABEL[jenis].toLowerCase()}.
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={7} className="border border-neutral-300 px-2 py-1.5 text-right font-semibold">
                  Total
                </td>
                <td className="border border-neutral-300 px-2 py-1.5 text-right font-bold whitespace-nowrap tabular-nums">
                  {fmtRp(total)}
                </td>
              </tr>
            </tfoot>
          </table>

          {error && (
            <p role="alert" className="no-print mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="mt-10 flex flex-wrap items-start justify-between gap-6 text-[12px]">
            <div>
              <p className="text-neutral-500">Hormat Kami,</p>
              <p className="mt-10 font-semibold">Rumah Aqiqah</p>
            </div>
            <p className="text-right">
              {data.kota ?? '—'}, {fmtDate(data.tgl_eksekusi)}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
