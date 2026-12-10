'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Package,
  Plus,
  Search,
  Truck,
  X,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { fmtDate, fmtNum } from '@/lib/utils/format'
import { useNotifikasi } from '@/app/(app)/notifikasi-provider'
import { type EkspedisiOpt } from '@/lib/inventory/ekspedisi'
import {
  statusBatchPengajuan,
  statusNormPengajuan as statusNorm,
  type StatusBatchPengajuan,
} from '@/lib/inventory/pengajuan-badge'
import WaEkspedisi from './wa-ekspedisi'
import TambahEkspedisi from './tambah-ekspedisi'

export type PengajuanRow = {
  batch_id: string
  batch_date: string
  id_lokasi: string
  nama_lokasi: string
  status: string
  created_at: string
  sku: string
  qty: number
  qty_disetujui: number
  qty_dikirim: number
  qty_diterima: number
  nama_barang: string | null
  alasan_tolak: string | null
  ditolak_oleh: string | null
  ditolak_at: string | null
  nama_penolak: string | null
}

type FilterStatus = 'semua' | StatusBatchPengajuan

const PILL: Record<string, string> = {
  DIAJUKAN: 'border-emas/70 bg-emas/15 text-maroon',
  DISETUJUI: 'border-green-300 bg-green-50 text-green-700',
  DIKIRIM: 'border-[#133fed]/70 bg-[#133fed]/15 text-[#133fed]',
  DITERIMA: 'border-teal-300 bg-teal-50 text-teal-700',
  DITERIMA_SEBAGIAN: 'border-orange-300 bg-orange-100 text-orange-700',
  DITOLAK: 'border-red-300 bg-red-50 text-red-700',
  DIBATALKAN: 'border-input bg-muted text-muted-foreground',
}

const LABEL_STATUS: Record<string, string> = {
  DIAJUKAN: 'Diajukan',
  DISETUJUI: 'Disetujui',
  DIKIRIM: 'Dikirim',
  DITERIMA: 'Diterima',
  DITERIMA_SEBAGIAN: 'Diterima Sebagian',
  DITOLAK: 'Ditolak',
  DIBATALKAN: 'Dibatalkan',
}

const IKON_STATUS: Record<string, React.ComponentType<{ className?: string }>> = {
  DIAJUKAN: Clock,
  DISETUJUI: CheckCircle2,
  DIKIRIM: Truck,
  DITERIMA: Package,
  DITERIMA_SEBAGIAN: Package,
  DITOLAK: X,
  DIBATALKAN: AlertTriangle,
}

const TONE_STATUS: Record<string, string> = {
  DIAJUKAN: 'bg-emas/20 text-[#8a6700]',
  DISETUJUI: 'bg-sky-50 text-sky-600',
  DIKIRIM: 'bg-blue-50 text-blue-600',
  DITERIMA: 'bg-teal-50 text-teal-600',
  DITERIMA_SEBAGIAN: 'bg-amber-50 text-amber-700',
  DITOLAK: 'bg-red-50 text-red-600',
  DIBATALKAN: 'bg-muted text-muted-foreground',
}

const TAB: FilterStatus[] = [
  'semua',
  'DIAJUKAN',
  'DISETUJUI',
  'DIKIRIM',
  'DITERIMA_SEBAGIAN',
  'DITERIMA',
  'DITOLAK',
]

const HALAMAN = 4

const HARI = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const JAM = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const tanggalWib = (iso?: string | null): string | null => {
  if (!iso || Number.isNaN(+new Date(iso))) return null
  return HARI.format(new Date(iso))
}

const jamWib = (iso?: string | null): string | null => {
  if (!iso || Number.isNaN(+new Date(iso))) return null
  return JAM.format(new Date(iso))
}

const pillStatus = (s: string | null | undefined) =>
  PILL[statusNorm(s)] ?? 'border-input bg-muted text-muted-foreground'
const labelStatus = (s: string | null | undefined) => LABEL_STATUS[statusNorm(s)] ?? String(s ?? '—')
const n = (v: unknown) => {
  const x = Number(v ?? 0)
  return Number.isFinite(x) ? x : 0
}
const outstanding = (r: PengajuanRow) => Math.max(0, n(r.qty_dikirim) - n(r.qty_diterima))
const sisaKirim = (r: PengajuanRow) => Math.max(0, n(r.qty_disetujui) - n(r.qty_dikirim))

const inputCls =
  'h-9 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'
const btnGhost =
  'inline-flex h-9 items-center gap-1.5 rounded-lg border border-input px-3 text-[15px] font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50'
const btnMarun =
  'inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3 text-[15px] font-semibold text-white hover:opacity-90 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  tone,
}: {
  label: string
  value: number
  sub: string
  icon: React.ComponentType<{ className?: string }>
  tone: 'brand' | 'amber' | 'sky' | 'teal' | 'red'
}) {
  const warna = {
    brand: 'bg-brand/10 text-maroon',
    amber: 'bg-emas/20 text-[#8a6700]',
    sky: 'bg-sky-50 text-sky-600',
    teal: 'bg-teal-50 text-teal-600',
    red: 'bg-red-50 text-red-600',
  }[tone]
  return (
    <div className="relative rounded-xl border bg-card px-4 py-3.5">
      <p className="text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>
      <span aria-hidden className={`absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-lg ${warna}`}>
        <Icon className="h-4.5 w-4.5" />
      </span>
    </div>
  )
}

export default function DaftarPengajuan({
  initialRows,
  mode,
  namaLokasi,
  stokPusat,
  kategoriMap,
  daftarEkspedisi,
  initialBatch = null,
}: {
  initialRows: PengajuanRow[]
  mode: 'cabang' | 'pusat'
  namaLokasi: string
  stokPusat: Record<string, number>
  kategoriMap: Record<string, string>
  daftarEkspedisi: EkspedisiOpt[]
  initialBatch?: string | null
}) {
  const router = useRouter()
  const [prevInitial, setPrevInitial] = useState(initialRows)
  const [rows, setRows] = useState(initialRows)
  if (prevInitial !== initialRows) {
    setPrevInitial(initialRows)
    setRows(initialRows)
  }
  const [filter, setFilter] = useState<FilterStatus>(
    mode === 'pusat' && !initialBatch ? 'DIAJUKAN' : 'semua',
  )
  const [cari, setCari] = useState('')
  const [tanggal, setTanggal] = useState('')
  const [halaman, setHalaman] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [putusanBatch, setPutusanBatch] = useState<string | null>(null)
  const [keputusanMap, setKeputusanMap] = useState<Record<string, 'setuju' | 'tolak'>>({})
  const [alasanMap, setAlasanMap] = useState<Record<string, string>>({})
  const [qtySetujuMap, setQtySetujuMap] = useState<Record<string, string>>({})
  const [qtyKirimMap, setQtyKirimMap] = useState<Record<string, string>>({})
  const [qtyTerimaMap, setQtyTerimaMap] = useState<Record<string, string>>({})
  const [daftarEkspedisiState, setDaftarEkspedisiState] = useState<EkspedisiOpt[]>(daftarEkspedisi)
  const { pendingCount } = useNotifikasi()
  const [bannerDismissed, setBannerDismissed] = useState(0)
  const adaBaru = mode === 'pusat' && pendingCount > bannerDismissed

  const grupSemua = useMemo(() => {
    const byBatch = new Map<string, PengajuanRow[]>()
    for (const r of rows) {
      if (initialBatch && r.batch_id !== initialBatch) continue
      const arr = byBatch.get(r.batch_id) ?? []
      arr.push(r)
      byBatch.set(r.batch_id, arr)
    }
    const cards: Array<{
      batchId: string
      items: PengajuanRow[]
      first: PengajuanRow
      statusLabel: StatusBatchPengajuan
    }> = []
    for (const [batchId, items] of byBatch) {
      cards.push({
        batchId,
        items,
        first: items[0],
        statusLabel: statusBatchPengajuan(items),
      })
    }
    return cards.sort((a, b) => {
      const t = String(b.first.created_at).localeCompare(String(a.first.created_at))
      if (t !== 0) return t
      return a.batchId.localeCompare(b.batchId)
    })
  }, [rows, initialBatch])

  const grupTanggal = useMemo(
    () => grupSemua.filter((g) => !tanggal || tanggalWib(g.first.created_at) === tanggal),
    [grupSemua, tanggal],
  )

  const stats = useMemo(() => {
    const hitung: Record<StatusBatchPengajuan, number> = {
      DIAJUKAN: 0,
      DISETUJUI: 0,
      DIKIRIM: 0,
      DITERIMA: 0,
      DITERIMA_SEBAGIAN: 0,
      DITOLAK: 0,
      DIBATALKAN: 0,
    }
    for (const g of grupTanggal) hitung[g.statusLabel]++
    return { total: grupTanggal.length, ...hitung }
  }, [grupTanggal])

  const grupTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase()
    return grupTanggal.filter((g) => {
      if (filter !== 'semua' && g.statusLabel !== filter) return false
      if (!q) return true
      const teks = [
        g.batchId,
        g.first.nama_lokasi,
        g.first.alasan_tolak,
        g.first.nama_penolak,
        LABEL_STATUS[g.statusLabel] ?? g.statusLabel,
        ...g.items.flatMap((r) => [r.nama_barang, r.sku, kategoriMap[r.sku]]),
      ]
        .map((v) => String(v ?? '').toLowerCase())
        .join(' ')
      return teks.includes(q)
    })
  }, [grupTanggal, filter, cari, kategoriMap])

  const totalHalaman = Math.max(1, Math.ceil(grupTersaring.length / HALAMAN))
  const halamanAman = Math.min(halaman, totalHalaman)
  const grupTampil = grupTersaring.slice((halamanAman - 1) * HALAMAN, halamanAman * HALAMAN)

  async function batalkan(batchId: string, sku: string) {
    setBusy(`${batchId}:${sku}`)
    setError(null)
    try {
      const res = await fetch(`/api/pengajuan?batch_id=${encodeURIComponent(batchId)}&sku=${encodeURIComponent(sku)}`, {
        method: 'DELETE',
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        setError(json?.error ?? 'Gagal menghapus pengajuan')
        return
      }
      setRows((prev) => prev.filter((r) => r.batch_id !== batchId || r.sku !== sku))
      router.refresh()
    } finally {
      setBusy(null)
    }
  }

  async function simpanKeputusan(batchId: string, items: PengajuanRow[]) {
    const keputusan = items.map((r) => {
      const aksi = keputusanMap[r.sku]
      const qtySetuju = Math.floor(Number(qtySetujuMap[r.sku] ?? r.qty))
      return {
        sku: r.sku,
        aksi,
        alasan: aksi === 'tolak' ? (alasanMap[r.sku] ?? '').trim() : undefined,
        qty: aksi === 'setuju' ? qtySetuju : undefined,
      }
    })
    if (keputusan.some((k) => !k.aksi)) {
      setError('Tentukan Setujui atau Tolak untuk setiap barang')
      return
    }
    if (keputusan.some((k) => k.aksi === 'tolak' && !k.alasan)) {
      setError('Alasan penolakan wajib diisi untuk setiap barang yang ditolak')
      return
    }
    if (keputusan.some((k) => k.aksi === 'setuju' && (!Number.isInteger(k.qty) || (k.qty ?? 0) < 1))) {
      setError('Qty approval harus bilangan bulat > 0')
      return
    }
    setBusy(batchId)
    setError(null)
    try {
      const res = await fetch(`/api/pengajuan/${batchId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi: 'putuskan', keputusan }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        setError(json?.error ?? 'Gagal memproses')
        router.refresh()
        return
      }
      const hasil = new Map<string, string>(
        ((json?.hasil ?? []) as { sku: string; status: string }[]).map((h) => [h.sku, h.status]),
      )
      const now = new Date().toISOString()
      setRows((prev) =>
        prev.map((r) => {
          const status = hasil.get(r.sku)
          if (r.batch_id !== batchId || !status) return r
          if (status === 'DITOLAK') {
            return {
              ...r,
              status,
              alasan_tolak: (alasanMap[r.sku] ?? '').trim() || null,
              ditolak_oleh: (json?.oleh as string | undefined) ?? r.ditolak_oleh,
              ditolak_at: now,
            }
          }
          const qtySetuju = Math.floor(Number(qtySetujuMap[r.sku] ?? r.qty))
          return { ...r, status, qty_disetujui: qtySetuju }
        }),
      )
      setPutusanBatch(null)
      setKeputusanMap({})
      setAlasanMap({})
      setQtySetujuMap({})
      router.refresh()
    } finally {
      setBusy(null)
    }
  }

  async function putuskan(
    batchId: string,
    sku: string,
    aksi: 'setuju' | 'kirim' | 'terima' | 'batal',
    qty?: number,
  ) {
    const key = `${batchId}:${sku}`
    setBusy(key)
    setError(null)
    try {
      const res = await fetch(`/api/pengajuan/${batchId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi, sku, ...(qty != null && Number.isFinite(qty) ? { qty } : {}) }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        setError(json?.error ?? 'Gagal memproses')
        router.refresh()
        return
      }
      router.refresh()
    } finally {
      setBusy(null)
    }
  }

  function resetFilter() {
    setCari('')
    setTanggal('')
    setFilter('semua')
    setHalaman(1)
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">
            Inventory · {namaLokasi} · Pengajuan Baru
          </p>
          <h1 className="mt-1 font-heading text-3xl font-semibold tracking-[-0.03em] text-maroon sm:text-4xl">
            {mode === 'pusat' ? 'Pengajuan Restock' : 'History Pengajuan Stok'}
          </h1>
          <span aria-hidden className="mt-2 block h-1 w-12 rounded-full bg-linear-to-r from-brand to-emas" />
          <p className="mt-3 max-w-3xl text-sm text-muted-foreground">
            Riwayat pengajuan logistik barang cabang ke gudang logistik pusat. Pantau real-time status validasi,
            approval, dan stok yang diterima cabang.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {mode === 'pusat' && (
            <TambahEkspedisi onAdded={(e) => setDaftarEkspedisiState((prev) => [...prev, e].sort((a, b) => a.nama.localeCompare(b.nama)))} />
          )}
          {mode === 'cabang' && (
            <Link href="/inventory/cabang" className={btnMarun}>
              <Plus className="h-4 w-4" aria-hidden />
              Buat Pengajuan Baru
            </Link>
          )}
        </div>
      </header>

      {error && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {adaBaru && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800"
        >
          <span>{pendingCount} pengajuan menunggu keputusan</span>
          <button
            type="button"
            onClick={() => setBannerDismissed(pendingCount)}
            className="shrink-0 rounded-md px-2 py-1 text-xs font-medium hover:bg-amber-100 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
          >
            Tutup
          </button>
        </div>
      )}

      {initialBatch && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-brand/30 bg-brand/5 px-3 py-2 text-sm">
          <span>
            Menampilkan batch <span className="font-semibold">{initialBatch}</span>
          </span>
          <button
            type="button"
            onClick={() => router.replace('/inventory/history')}
            className="rounded-full border border-input px-3 py-1 text-xs font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
          >
            Tampilkan semua
          </button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Total Pengajuan" value={stats.total} sub="Batch tercatat" icon={Package} tone="brand" />
        <StatCard
          label="Menunggu Review"
          value={stats.DIAJUKAN}
          sub="Antrean pusat"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Disetujui / Kirim"
          value={stats.DISETUJUI + stats.DIKIRIM}
          sub="Proses"
          icon={Truck}
          tone="sky"
        />
        <StatCard
          label="Diterima Cabang"
          value={stats.DITERIMA}
          sub="Diterima"
          icon={CheckCircle2}
          tone="teal"
        />
        <StatCard
          label="Ditolak"
          value={stats.DITOLAK}
          sub="Ditolak"
          icon={AlertTriangle}
          tone="red"
        />
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
          {TAB.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setFilter(s)
                setHalaman(1)
              }}
              aria-pressed={filter === s}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium tabular-nums focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none ${
                filter === s ? 'bg-brand text-white' : 'border border-input hover:bg-muted'
              }`}
            >
              {s === 'semua' ? 'Semua' : LABEL_STATUS[s]}
              {(() => {
                const c = s === 'semua' ? stats.total : stats[s as keyof typeof stats] ?? 0
                return c > 0 ? (
                  <span className={filter === s ? 'opacity-80' : 'text-muted-foreground'}>{c}</span>
                ) : null
              })()}
            </button>
          ))}
          <span className="ml-auto text-xs text-muted-foreground">
            Menampilkan {grupTampil.length ? (halamanAman - 1) * HALAMAN + 1 : 0}–
            {Math.min(halamanAman * HALAMAN, grupTersaring.length)} dari {grupTersaring.length} Batch {namaLokasi}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <div className="relative min-w-[240px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              type="search"
              value={cari}
              onChange={(e) => {
                setCari(e.target.value)
                setHalaman(1)
              }}
              placeholder="Cari nomor batch, nama barang, atau alasan pengajuan…"
              aria-label="Cari pengajuan"
              className={`${inputCls} w-full pl-9`}
            />
          </div>
          <input
            type="date"
            value={tanggal}
            onChange={(e) => {
              setTanggal(e.target.value)
              setHalaman(1)
            }}
            aria-label="Filter tanggal masuk"
            className={inputCls}
          />
          <button type="button" onClick={resetFilter} className={btnGhost}>
            Reset Filter
          </button>
        </div>

        {grupTampil.length ? (
          <ul className="divide-y">
            {grupTampil.map((g) => {
              const diajukanItems = g.items.filter((r) => statusNorm(r.status) === 'DIAJUKAN')
              const nSetuju = diajukanItems.filter((r) => keputusanMap[r.sku] === 'setuju').length
              const nTolak = diajukanItems.filter((r) => keputusanMap[r.sku] === 'tolak').length
              const lengkap = diajukanItems.every((r) => {
                const k = keputusanMap[r.sku]
                return k === 'setuju' || (k === 'tolak' && Boolean((alasanMap[r.sku] ?? '').trim()))
              })
              const status = statusNorm(g.statusLabel)
              const Ikon = IKON_STATUS[status] ?? Package
              const penolak = g.items.find((r) => r.nama_penolak)?.nama_penolak
              const jamMasuk = jamWib(g.first.created_at)
              return (
                <li key={g.batchId} className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-start gap-3">
                    <span
                      aria-hidden
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${TONE_STATUS[status] ?? 'bg-muted text-muted-foreground'}`}
                    >
                      <Ikon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-semibold">Batch {g.batchId}</span>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold tracking-widest uppercase ${pillStatus(status)}`}
                        >
                          {labelStatus(status)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {g.first.nama_lokasi} • Masuk: {fmtDate(g.first.created_at)}
                        {jamMasuk ? `, ${jamMasuk} WIB` : ''}
                        {status === 'DITOLAK' && penolak ? ` • Ditolak oleh: ${penolak}` : ''}
                      </p>
                    </div>
                    {mode === 'pusat' && (status === 'DISETUJUI' || status === 'DIKIRIM') && (() => {
                      const barangWa = g.items
                        .map((it) => ({
                          nama_barang: it.nama_barang,
                          sku: it.sku,
                          qty: status === 'DIKIRIM' ? Math.max(0, n(it.qty_dikirim) - n(it.qty_diterima)) : Math.max(0, n(it.qty_disetujui) - n(it.qty_dikirim)),
                        }))
                        .filter((it) => it.qty > 0)
                      return barangWa.length ? (
                        <WaEkspedisi
                          batchId={g.batchId}
                          tujuan={g.first.nama_lokasi}
                          barang={barangWa}
                          daftarAwal={daftarEkspedisiState}
                        />
                      ) : null
                    })()}
                  </div>

                  {mode === 'pusat' && diajukanItems.length > 0 && (
                    <div className="mt-3">
                      {putusanBatch === g.batchId ? (
                        <div className="space-y-3 rounded-lg border border-brand/30 bg-brand/5 p-3">
                          <div>
                            <p className="text-sm font-semibold text-maroon">
                              Keputusan untuk {diajukanItems.length} barang
                            </p>
                            <p className="text-sm text-muted-foreground">
                              Pilih Setujui/Tolak per barang, lalu simpan sekali untuk batch ini.
                            </p>
                          </div>
                          {diajukanItems.map((r) => {
                            const k = keputusanMap[r.sku]
                            return (
                              <div key={r.sku} className="rounded-lg border border-input bg-background p-3">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="text-[15px] font-medium">{r.nama_barang ?? r.sku}</p>
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                      Diminta {fmtNum(r.qty)} pcs · stok pusat {fmtNum(stokPusat[r.sku] ?? 0)}
                                    </p>
                                    {k === 'setuju' && (
                                      <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                                        <span>Qty disetujui</span>
                                        <input
                                          type="number"
                                          min={1}
                                          max={r.qty}
                                          value={qtySetujuMap[r.sku] ?? String(r.qty)}
                                          onChange={(e) => setQtySetujuMap((prev) => ({ ...prev, [r.sku]: e.target.value }))}
                                          className="h-8 w-24 rounded-lg border border-input px-2 text-sm tabular-nums"
                                        />
                                      </label>
                                    )}
                                  </div>
                                  <div className="flex shrink-0 gap-2">
                                    <button
                                      type="button"
                                      aria-pressed={k === 'setuju'}
                                      onClick={() => {
                                        setKeputusanMap((prev) => ({ ...prev, [r.sku]: 'setuju' }))
                                        setQtySetujuMap((prev) => ({ ...prev, [r.sku]: prev[r.sku] ?? String(r.qty) }))
                                      }}
                                      className={`inline-flex h-9 items-center rounded-full border px-4 text-[15px] font-semibold focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none ${
                                        k === 'setuju'
                                          ? 'border-green-600 bg-green-600 text-white'
                                          : 'border-input hover:bg-muted'
                                      }`}
                                    >
                                      Setujui
                                    </button>
                                    <button
                                      type="button"
                                      aria-pressed={k === 'tolak'}
                                      onClick={() => setKeputusanMap((prev) => ({ ...prev, [r.sku]: 'tolak' }))}
                                      className={`inline-flex h-9 items-center rounded-full border px-4 text-[15px] font-semibold focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:outline-none ${
                                        k === 'tolak'
                                          ? 'border-red-600 bg-red-600 text-white'
                                          : 'border-input hover:bg-muted'
                                      }`}
                                    >
                                      Tolak
                                    </button>
                                  </div>
                                </div>
                                {k === 'tolak' && (
                                  <textarea
                                    value={alasanMap[r.sku] ?? ''}
                                    onChange={(e) =>
                                      setAlasanMap((prev) => ({ ...prev, [r.sku]: e.target.value }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Escape') {
                                        setPutusanBatch(null)
                                        setKeputusanMap({})
                                        setAlasanMap({})
                                      }
                                    }}
                                    maxLength={500}
                                    rows={2}
                                    autoFocus
                                    aria-label={`Alasan penolakan ${r.nama_barang ?? r.sku}`}
                                    placeholder="Alasan penolakan — contoh: stok pusat sedang kosong"
                                    className="mt-2 w-full rounded-lg border border-input bg-white px-3 py-2 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                                  />
                                )}
                              </div>
                            )
                          })}
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <span className="mr-auto text-sm text-muted-foreground tabular-nums">
                              {nSetuju} disetujui · {nTolak} ditolak ·{' '}
                              {diajukanItems.length - nSetuju - nTolak} belum dipilih
                            </span>
                            <button
                              type="button"
                              disabled={busy === g.batchId || !lengkap}
                              onClick={() => simpanKeputusan(g.batchId, diajukanItems)}
                              className="inline-flex h-9 items-center rounded-full bg-brand px-4 text-[15px] font-bold text-white hover:bg-brand-hover disabled:opacity-50"
                            >
                              {busy === g.batchId ? '…' : 'Simpan Keputusan'}
                            </button>
                            <button
                              type="button"
                              disabled={busy === g.batchId}
                              onClick={() => {
                                setPutusanBatch(null)
                                setKeputusanMap({})
                                setAlasanMap({})
                                setQtySetujuMap({})
                              }}
                              className="inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted disabled:opacity-50"
                            >
                              Batal
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy === g.batchId}
                          onClick={() => {
                            setPutusanBatch(g.batchId)
                            setKeputusanMap({})
                            setAlasanMap({})
                            setQtySetujuMap(Object.fromEntries(diajukanItems.map((it) => [it.sku, String(it.qty)])))
                          }}
                          className="inline-flex h-9 items-center rounded-full bg-emas px-4 text-[15px] font-bold text-maroon hover:bg-emas-hover disabled:opacity-50"
                        >
                          Beri Keputusan ({diajukanItems.length})
                        </button>
                      )}
                    </div>
                  )}

                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[760px] table-fixed text-[13px]">
                      <colgroup>
                        <col className="w-[25%]" />
                        <col className="w-[17%]" />
                        <col className="w-[18%]" />
                        <col className="w-[15%]" />
                        <col className="w-[25%]" />
                      </colgroup>
                      <thead>
                        <tr className="border-y bg-muted/40 text-left text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                          <th className="px-3 py-2">Nama Barang &amp; SKU</th>
                          <th className="px-3 py-2">Kategori</th>
                          <th className="px-3 py-2 text-right">Qty</th>
                          <th className="px-3 py-2">Status Item</th>
                          <th className="px-3 py-2">Keterangan / Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {g.items.map((r) => {
                          const key = `${g.batchId}:${r.sku}`
                          const sibuk = busy === key
                          const out = outstanding(r)
                          const sisa = sisaKirim(r)
                          const qtyTampil = statusNorm(r.status) === 'DIAJUKAN' ? n(r.qty) : n(r.qty_disetujui)
                          return (
                            <tr key={key} className="align-top">
                              <td className="px-3 py-2 break-words">
                                <p className="font-medium">{r.nama_barang ?? r.sku}</p>
                                <p className="text-xs text-muted-foreground tabular-nums">SKU: {r.sku}</p>
                              </td>
                              <td className="px-3 py-2">
                                <span className="inline-block max-w-full rounded-md border bg-muted/40 px-2 py-1 text-xs break-words">
                                  {kategoriMap[r.sku] || '—'}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                                <p className="font-semibold">{fmtNum(qtyTampil)} pcs</p>
                                {statusNorm(r.status) !== 'DIAJUKAN' && statusNorm(r.status) !== 'DITOLAK' && statusNorm(r.status) !== 'DIBATALKAN' && (
                                  <p className="text-[11px] text-muted-foreground">
                                    Kirim {fmtNum(r.qty_dikirim)} · Terima {fmtNum(r.qty_diterima)} · Sisa {fmtNum(out)}
                                  </p>
                                )}
                              </td>
                              <td className="px-3 py-2">
                                <span
                                  className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold tracking-widest uppercase ${pillStatus(r.status)}`}
                                >
                                  {labelStatus(r.status)}
                                </span>
                              </td>
                              <td className="px-3 py-2 break-words">
                                <div className="flex flex-wrap items-center gap-2">
                                  {r.status === 'DIAJUKAN' && mode === 'cabang' && (
                                    <button
                                      type="button"
                                      disabled={sibuk}
                                      onClick={() => batalkan(g.batchId, r.sku)}
                                      className="inline-flex h-8 items-center rounded-lg border border-input px-2.5 text-xs hover:bg-muted disabled:opacity-50"
                                    >
                                      {sibuk ? '…' : 'Batalkan'}
                                    </button>
                                  )}
                                  {sisa > 0 && n(r.qty_dikirim) === 0 && mode === 'pusat' && (
                                    <>
                                      <input
                                        type="number"
                                        min={1}
                                        max={sisa}
                                        value={qtyKirimMap[key] ?? String(sisa)}
                                        onChange={(e) => setQtyKirimMap((prev) => ({ ...prev, [key]: e.target.value }))}
                                        aria-label={`Qty kirim ${r.nama_barang ?? r.sku}`}
                                        className="h-8 w-20 rounded-lg border border-input px-2 text-xs tabular-nums"
                                      />
                                      <button
                                        type="button"
                                        disabled={sibuk}
                                        onClick={() => putuskan(g.batchId, r.sku, 'kirim', Math.floor(Number(qtyKirimMap[key] ?? sisa)))}
                                        className="inline-flex h-8 items-center rounded-full bg-emas px-3 text-xs font-bold text-maroon hover:bg-emas-hover disabled:opacity-50"
                                      >
                                        {sibuk ? '…' : 'Kirim'}
                                      </button>
                                    </>
                                  )}
                                  {out > 0 && mode === 'cabang' && (
                                    <>
                                      <input
                                        type="number"
                                        min={1}
                                        max={out}
                                        value={qtyTerimaMap[key] ?? String(out)}
                                        onChange={(e) => setQtyTerimaMap((prev) => ({ ...prev, [key]: e.target.value }))}
                                        aria-label={`Qty terima ${r.nama_barang ?? r.sku}`}
                                        className="h-8 w-20 rounded-lg border border-input px-2 text-xs tabular-nums"
                                      />
                                      <button
                                        type="button"
                                        disabled={sibuk}
                                        onClick={() => putuskan(g.batchId, r.sku, 'terima', Math.floor(Number(qtyTerimaMap[key] ?? out)))}
                                        className="inline-flex h-8 items-center rounded-full bg-emas px-3 text-xs font-bold text-maroon hover:bg-emas-hover disabled:opacity-50"
                                      >
                                        {sibuk ? '…' : 'Terima'}
                                      </button>
                                    </>
                                  )}
                                </div>
                                {r.status === 'DITOLAK' && (
                                  <div className="mt-2 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-700">
                                    <span className="font-semibold">
                                      Alasan: {r.alasan_tolak || 'Tanpa alasan (data lama)'}
                                    </span>
                                    {r.nama_penolak && (
                                      <span className="mt-0.5 block">Diverifikasi oleh: {r.nama_penolak}</span>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <Card>
            <CardContent className="px-4 py-12 text-center">
              <p className="text-lg font-medium">Belum ada pengajuan{filter === 'semua' ? '' : ` ${LABEL_STATUS[filter]}`}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {mode === 'cabang'
                  ? 'Ajukan restock ke Gudang Pusat lewat tombol Buat Pengajuan Baru.'
                  : 'Pengajuan cabang yang masuk tampil di sini.'}
              </p>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm">
          <span className="text-muted-foreground">
            Menampilkan {grupTampil.length ? (halamanAman - 1) * HALAMAN + 1 : 0}–
            {Math.min(halamanAman * HALAMAN, grupTersaring.length)} dari {grupTersaring.length} batch
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setHalaman((h) => Math.max(1, h - 1))}
              disabled={halamanAman === 1}
              aria-label="Halaman sebelumnya"
              className="grid h-8 w-8 place-items-center rounded-lg border hover:bg-muted disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            {Array.from({ length: totalHalaman }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setHalaman(n)}
                aria-current={halamanAman === n ? 'page' : undefined}
                className={`grid h-8 min-w-8 place-items-center rounded-lg border px-2 tabular-nums ${
                  halamanAman === n ? 'bg-brand font-semibold text-white' : 'hover:bg-muted'
                }`}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setHalaman((h) => Math.min(totalHalaman, h + 1))}
              disabled={halamanAman === totalHalaman}
              aria-label="Halaman berikutnya"
              className="grid h-8 w-8 place-items-center rounded-lg border hover:bg-muted disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
