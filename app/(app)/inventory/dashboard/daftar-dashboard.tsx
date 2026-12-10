'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Boxes, PackageX, TriangleAlert } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { fmtDate, fmtNum } from '@/lib/utils/format'
import { inputCls } from '../_components/input-cls'
import { statusStock } from '../_components/status-stock'

export type DashStokRow = {
  sku: string
  nama_barang: string | null
  kategori: string | null
  satuan: string | null
  stock: number | null
  min_stock: number | null
  is_low: boolean | null
}

export type DashPengajuanRow = {
  batch_id: string
  id_lokasi: string
  nama_lokasi: string
  status: string
  created_at: string
  sku: string
  qty: number
  nama_barang: string | null
}

export type DashMutasiRow = {
  sku: string
  nama_barang: string | null
  jenis: string
  jumlah: number
  created_at: string
  tujuan?: { nama: string | null } | null
}

const PILL_PENGAJUAN: Record<string, string> = {
  DIAJUKAN: 'border-emas/70 bg-emas/15 text-maroon',
  DISETUJUI: 'border-green-300 bg-green-50 text-green-700',
  DIKIRIM: 'border-[#133fed]/70 bg-[#133fed]/15 text-[#133fed]',
  DITERIMA_SEBAGIAN: 'border-teal-300 bg-teal-50 text-teal-700',
  DITERIMA: 'border-teal-300 bg-teal-50 text-teal-700',
  DITOLAK: 'border-red-300 bg-red-50 text-red-700',
}

const PILL_JENIS: Record<string, string> = {
  MASUK: 'border-green-300 bg-green-50 text-green-700',
  KELUAR: 'border-emas/70 bg-emas/15 text-maroon',
  BATAL: 'border-red-300 bg-red-50 text-red-700',
}

function Kartu({
  label,
  nilai,
  note,
  icon: Icon,
  tone,
  onClick,
}: {
  label: string
  nilai: number
  note: string
  icon: typeof Boxes
  tone: string
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`flex w-full items-start justify-between gap-3 rounded-xl border border-input bg-card p-4 text-left shadow-xs transition-colors ${
        onClick ? 'hover:border-brand/60 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none' : 'cursor-default'
      }`}
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-muted-foreground">{label}</span>
        <span className="mt-1 block text-3xl font-semibold tabular-nums tracking-tight">{fmtNum(nilai)}</span>
        <span className="mt-1 block text-xs text-muted-foreground">{note}</span>
      </span>
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${tone}`}>
        <Icon aria-hidden className="size-5" />
      </span>
    </button>
  )
}

export default function DaftarDashboard({
  namaUser,
  stok,
  pengajuan,
  mutasi,
}: {
  namaUser: string
  stok: DashStokRow[]
  pengajuan: DashPengajuanRow[]
  mutasi: DashMutasiRow[]
}) {
  const router = useRouter()
  const [q, setQ] = useState('')

  const hitung = useMemo(() => {
    let low = 0
    let habis = 0
    for (const r of stok) {
      const kind = statusStock(r)
      if (kind === 'low') low++
      if (kind === 'habis') habis++
    }
    return { total: stok.length, low, habis }
  }, [stok])

  const tampil = useMemo(() => {
    const cari = q.trim().toLowerCase()
    if (!cari) return pengajuan.slice(0, 15)
    return pengajuan
      .filter((r) =>
        [r.nama_barang ?? '', r.sku, r.nama_lokasi, r.batch_id].some((v) =>
          v.toLowerCase().includes(cari),
        ),
      )
      .slice(0, 15)
  }, [pengajuan, q])

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">
          Inventory · Gudang Pusat
        </p>
        <h1 className="mt-1 font-heading text-4xl font-semibold tracking-[-0.03em] text-maroon">
          Selamat Datang, {namaUser}
        </h1>
        <span aria-hidden className="mt-2 block h-1 w-12 rounded-full bg-linear-to-r from-brand to-emas" />
        <p className="mt-3 text-sm text-muted-foreground">
          Pantau stok gudang pusat dan pengajuan restock cabang.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Kartu
          label="Total Items"
          nilai={hitung.total}
          note="Barang tercatat di Gudang Pusat"
          icon={Boxes}
          tone="bg-brand/10 text-brand"
          onClick={() => router.push('/inventory/pusat')}
        />
        <Kartu
          label="Low Stock"
          nilai={hitung.low}
          note="Stok ≤ batas minimum"
          icon={TriangleAlert}
          tone="bg-emas/15 text-maroon"
          onClick={() => router.push('/inventory/pusat')}
        />
        <Kartu
          label="Out of Stock"
          nilai={hitung.habis}
          note="Stok habis (0)"
          icon={PackageX}
          tone="bg-red-50 text-red-700"
          onClick={() => router.push('/inventory/pusat')}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="py-0">
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Pengajuan Restock</h2>
              <label className="relative">
                <span className="sr-only">Cari pengajuan</span>
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Cari barang, SKU, cabang, batch"
                  className={`${inputCls} w-full sm:w-68`}
                />
              </label>
            </div>

            {tampil.length ? (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-[15px]">
                  <thead>
                    <tr className="border-b text-left text-xs tracking-wide text-muted-foreground uppercase">
                      <th className="py-2 pr-3 font-medium">Barang</th>
                      <th className="py-2 pr-3 font-medium">Cabang</th>
                      <th className="py-2 pr-3 text-right font-medium">Qty</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 text-right font-medium">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tampil.map((r) => (
                      <tr
                        key={`${r.batch_id}:${r.sku}`}
                        role="link"
                        tabIndex={0}
                        onClick={() => router.push(`/inventory/history?batch=${encodeURIComponent(r.batch_id)}`)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            router.push(`/inventory/history?batch=${encodeURIComponent(r.batch_id)}`)
                          }
                        }}
                        className="cursor-pointer border-b border-input/60 last:border-0 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
                        title={`Buka batch ${r.batch_id}`}
                      >
                        <td className="py-2.5 pr-3">
                          <span className="font-medium">{r.nama_barang ?? r.sku}</span>
                          <span className="block text-xs text-muted-foreground">{r.sku}</span>
                        </td>
                        <td className="py-2.5 pr-3">{r.nama_lokasi}</td>
                        <td className="py-2.5 pr-3 text-right tabular-nums">{fmtNum(r.qty)}</td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`inline-block rounded border px-2 py-0.5 text-[11px] font-bold tracking-widest uppercase ${
                              PILL_PENGAJUAN[r.status] ?? ''
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap text-muted-foreground">
                          {fmtDate(r.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-4 rounded-lg border border-input px-3 py-6 text-center text-sm text-muted-foreground">
                {q.trim() ? 'Tidak ada pengajuan yang cocok.' : 'Belum ada pengajuan restock dari cabang.'}
              </p>
            )}

            <button
              type="button"
              onClick={() => router.push('/inventory/history')}
              className="mt-3 text-sm font-semibold text-brand hover:underline focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
            >
              Lihat semua pengajuan
            </button>
          </CardContent>
        </Card>

        <Card className="py-0">
          <CardContent className="p-4 sm:p-5">
            <h2 className="text-lg font-semibold">Mutasi Terbaru</h2>
            <p className="text-sm text-muted-foreground">Barang masuk dan keluar terakhir di Gudang Pusat.</p>

            {mutasi.length ? (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-[15px]">
                  <thead>
                    <tr className="border-b text-left text-xs tracking-wide text-muted-foreground uppercase">
                      <th className="py-2 pr-3 font-medium">Tanggal</th>
                      <th className="py-2 pr-3 font-medium">Jenis</th>
                      <th className="py-2 pr-3 font-medium">Barang</th>
                      <th className="py-2 pr-3 font-medium">Tujuan Pengiriman</th>
                      <th className="py-2 text-right font-medium">Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mutasi.map((m, i) => (
                      <tr key={`${m.sku}:${m.created_at}:${i}`} className="border-b border-input/60 last:border-0">
                        <td className="py-2.5 pr-3 whitespace-nowrap text-muted-foreground">
                          {fmtDate(m.created_at)}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`inline-block rounded border px-2 py-0.5 text-[11px] font-bold tracking-widest uppercase ${
                              PILL_JENIS[m.jenis] ?? ''
                            }`}
                          >
                            {m.jenis}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3">{m.nama_barang ?? m.sku}</td>
                        <td className="py-2.5 pr-3">
                          {m.jenis === 'KELUAR' && m.tujuan?.nama ? (
                            <span className="inline-block rounded border border-input bg-muted/50 px-2 py-0.5 text-xs tabular-nums">
                              {m.tujuan.nama}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="py-2.5 text-right tabular-nums">{fmtNum(m.jumlah)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-4 rounded-lg border border-input px-3 py-6 text-center text-sm text-muted-foreground">
                Belum ada mutasi stok di Gudang Pusat.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <p className="text-xs text-muted-foreground">
        Menipis = stok ≤ batas minimum · Habis = stok 0.
      </p>
    </div>
  )
}
