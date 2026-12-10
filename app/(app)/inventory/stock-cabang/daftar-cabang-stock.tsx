'use client'

import { useMemo, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { fmtNum, fmtRp } from '@/lib/utils/format'
import { inputCls } from '../_components/input-cls'
import { KIND_LABEL, PILL_STOCK, statusStock } from '../_components/status-stock'

export type CabangStockRow = {
  id_lokasi: string
  sku: string
  nama_barang: string | null
  satuan: string | null
  stock: number | null
  hold_qty: number | null
  stock_tersedia: number | null
  min_stock: number | null
  hpp_average: number | null
  is_low: boolean | null
}

export default function DaftarCabangStock({
  initialRows,
  lokasiNama,
}: {
  initialRows: CabangStockRow[]
  lokasiNama: Record<string, string>
}) {
  const [q, setQ] = useState('')
  const [lokasi, setLokasi] = useState('semua')

  const lokasiTersedia = useMemo(() => {
    const ids = [...new Set(initialRows.map((r) => r.id_lokasi))]
    return ids.sort((a, b) => (lokasiNama[a] ?? a).localeCompare(lokasiNama[b] ?? b))
  }, [initialRows, lokasiNama])

  const tampil = useMemo(() => {
    const k = q.trim().toLowerCase()
    return initialRows.filter(
      (r) =>
        (lokasi === 'semua' || r.id_lokasi === lokasi) &&
        (!k ||
          String(r.nama_barang ?? r.sku).toLowerCase().includes(k) ||
          String(r.sku ?? '').toLowerCase().includes(k)),
    )
  }, [initialRows, q, lokasi])

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">Inventory · Cabang</p>
        <h1 className="mt-1 font-heading text-4xl font-semibold tracking-[-0.03em] text-maroon">Stok Semua Cabang</h1>
        <span aria-hidden className="mt-2 block h-1 w-12 rounded-full bg-linear-to-r from-brand to-emas" />
        <p className="mt-3 text-sm text-muted-foreground">
          Stok tiap cabang · {initialRows.length} baris
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari barang"
          aria-label="Cari barang"
          className={`${inputCls} max-w-xs flex-1`}
        />
        {[{ id: 'semua', label: 'Semua lokasi' }, ...lokasiTersedia.map((id) => ({ id, label: lokasiNama[id] ?? id }))].map(
          (l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLokasi(l.id)}
              aria-pressed={lokasi === l.id}
              className={`inline-flex h-9 items-center rounded-full border px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none ${
                lokasi === l.id ? 'border-brand bg-brand font-semibold text-white' : 'border-input hover:bg-muted'
              }`}
            >
              {l.label}
            </button>
          ),
        )}
      </div>

      {tampil.length ? (
        <Card className="py-0">
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-[15px] tabular-nums">
              <thead>
                <tr className="sticky top-0 z-10 border-b bg-maroon/5 text-xs tracking-wide text-muted-foreground uppercase backdrop-blur-sm">
                  <th scope="col" className="px-3 py-3 font-medium">Lokasi</th>
                  <th scope="col" className="px-3 py-3 font-medium">Nama</th>
                  <th scope="col" className="px-3 py-3 font-medium">Satuan</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Stock</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Dipesan</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Tersedia</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Min</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">HPP Rata-rata</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {tampil.map((r) => {
                  const kind = statusStock(r)
                  return (
                    <tr key={`${r.id_lokasi}:${r.sku}`} className="border-b last:border-0 odd:bg-muted/20 hover:bg-muted/50">
                      <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">
                        {lokasiNama[r.id_lokasi] ?? r.id_lokasi}
                      </td>
                      <td className="px-3 py-2.5">{r.nama_barang ?? r.sku}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">{r.satuan ?? '—'}</td>
                      <td className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">{fmtNum(r.stock)}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap text-muted-foreground">{fmtNum(r.hold_qty ?? 0)}</td>
                      <td className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">{fmtNum(r.stock_tersedia ?? 0)}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap text-muted-foreground">
                        {r.min_stock == null ? '-' : fmtNum(r.min_stock)}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(r.hpp_average)}</td>
                      <td className="px-3 py-2.5 text-right">
                        <span className={`inline-block rounded border px-2 py-0.5 text-xs font-bold tracking-widest uppercase ${PILL_STOCK[kind]}`}>
                          {KIND_LABEL[kind]}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="px-4 py-10 text-center">
            <p className="text-lg font-medium">
              {q || lokasi !== 'semua' ? 'Tidak ada stok cabang yang cocok' : 'Belum ada stok di cabang'}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Stok tiap cabang muncul setelah pengajuan cabang diterima.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
