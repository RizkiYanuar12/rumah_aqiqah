'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Lock,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react'
import { fmtDate, fmtRp } from '@/lib/utils/format'
import type { JenisPoTampil, PoRow, PoRowKategori } from '@/lib/po'
import PoDokumen from './po-dokumen'

const LABEL: Record<JenisPoTampil, string> = {
  hewan: 'Hewan',
  masak: 'Masak',
  lainnya: 'Lainnya',
}
const KATEGORI = Object.keys(LABEL) as JenisPoTampil[]
const HALAMAN = 4

const PILL: Record<string, string> = {
  PAID: 'border-emerald-700 bg-emerald-700 text-white',
  UNPAID: 'border-emas bg-emas text-maroon',
}

const inputCls =
  'h-9 rounded-lg border border-input bg-transparent px-3 text-sm focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'
const btnGhost =
  'inline-flex h-9 items-center gap-1.5 rounded-lg border border-input px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50'
const btnMarun =
  'inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-semibold text-white hover:opacity-90 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'
const btnKecil =
  'inline-flex h-8 items-center gap-1 rounded-lg border border-input px-2.5 text-[13px] font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50'

const WIB = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const tanggalWib = (iso?: string | null): string | null => {
  if (!iso || Number.isNaN(+new Date(iso))) return null
  return WIB.format(new Date(iso))
}

const selisihHari = (iso?: string | null): number | null => {
  const tgl = tanggalWib(iso)
  const hariIni = tanggalWib(new Date().toISOString())
  if (!tgl || !hariIni) return null
  const keTanggal = (s: string) => {
    const [y, m, d] = s.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((keTanggal(tgl) - keTanggal(hariIni)) / 86_400_000)
}

const labelHari = (iso?: string | null): string | null => {
  const d = selisihHari(iso)
  if (d == null) return null
  if (d === 0) return 'Hari ini'
  return d > 0 ? `H-${d}` : `H+${Math.abs(d)}`
}

const totalBiaya = (r: PoRow) => r.items.reduce((s, it) => s + Number(it.harga) * Number(it.qty), 0)
const daftarAnak = (r: PoRow) =>
  (r.items[0]?.keterangan ?? '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)
const spesifikasi = (r: PoRow) => r.items.map((it) => `${Number(it.qty) || 0}x ${it.item}`).join(', ')

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  tone,
}: {
  label: string
  value: string
  sub?: string
  icon: React.ComponentType<{ className?: string }>
  tone: 'brand' | 'amber' | 'sky' | 'emerald'
}) {
  const warna = {
    brand: 'bg-brand/10 text-maroon',
    amber: 'bg-emas/20 text-[#8a6700]',
    sky: 'bg-sky-50 text-sky-600',
    emerald: 'bg-emerald-50 text-emerald-700',
  }[tone]
  return (
    <div className="relative rounded-xl border bg-card px-4 py-3.5">
      <p className="text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
      <span aria-hidden className={`absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-lg ${warna}`}>
        <Icon className="h-4.5 w-4.5" />
      </span>
    </div>
  )
}

export default function DaftarPo({ rows }: { rows: PoRowKategori[] }) {
  const router = useRouter()
  const [cetak, setCetak] = useState<PoRowKategori | null>(null)
  const [saving, setSaving] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<'semua' | 'unpaid' | 'paid' | 'batal'>('semua')
  const [cari, setCari] = useState('')
  const [vendor, setVendor] = useState('')
  const [kategori, setKategori] = useState('')
  const [halaman, setHalaman] = useState(1)

  const stats = useMemo(() => {
    const bulan = tanggalWib(new Date().toISOString())?.slice(0, 7)
    const dibulanIni = rows.filter((r) => tanggalWib(r.created_at)?.slice(0, 7) === bulan)
    const unpaid = rows.filter((r) => r.status === 'UNPAID')
    const paid = rows.filter((r) => r.status === 'PAID')
    const pekanIni = rows.filter((r) => {
      const d = selisihHari(r.tgl_eksekusi)
      return d != null && d >= 0 && d <= 7
    })
    return {
      bulan: { po: dibulanIni.length, nilai: dibulanIni.reduce((s, r) => s + totalBiaya(r), 0) },
      unpaid: { po: unpaid.length, nilai: unpaid.reduce((s, r) => s + totalBiaya(r), 0) },
      pekan: pekanIni.length,
      paid: { po: paid.length, nilai: paid.reduce((s, r) => s + totalBiaya(r), 0) },
    }
  }, [rows])

  const vendors = useMemo(
    () => [...new Set(rows.map((r) => r.nama_vendor_label).filter((v): v is string => !!v))].sort(),
    [rows],
  )
  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase()
    return rows.filter((r) => {
      if (tab === 'unpaid' && r.status !== 'UNPAID') return false
      if (tab === 'paid' && r.status !== 'PAID') return false
      if (tab === 'batal') return false
      if (vendor && r.nama_vendor_label !== vendor) return false
      if (kategori && r.jenis !== kategori) return false
      if (!q) return true
      const teks = [r.no_po, r.nama_customer, r.nama_vendor_label, ...r.items.map((it) => it.item)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return teks.includes(q)
    })
  }, [rows, tab, cari, vendor, kategori])

  const totalHalaman = Math.max(1, Math.ceil(tersaring.length / HALAMAN))
  const halamanAman = Math.min(halaman, totalHalaman)
  const tampil = tersaring.slice((halamanAman - 1) * HALAMAN, halamanAman * HALAMAN)

  const tabList = [
    { id: 'semua' as const, label: 'Semua PO', jumlah: rows.length },
    { id: 'unpaid' as const, label: 'Belum dibayar', jumlah: stats.unpaid.po },
    { id: 'paid' as const, label: 'Sudah Lunas', jumlah: stats.paid.po },
    { id: 'batal' as const, label: 'Dibatalkan', jumlah: 0 },
  ]

  function aturTab(id:typeof tab) {
    setTab(id)
    setHalaman(1)
  }

  function ekspor() {
    const baris = [
      ['No. PO', 'Kategori', 'Dibuat', 'Tgl Eksekusi', 'Customer', 'Vendor', 'Spesifikasi', 'Total Biaya', 'Status'],
      ...tersaring.map((r) => [
        r.no_po ?? '',
        LABEL[r.jenis],
        fmtDate(r.created_at),
        fmtDate(r.tgl_eksekusi),
        r.nama_customer ?? '',
        r.nama_vendor_label ?? '',
        spesifikasi(r),
        String(totalBiaya(r)),
        r.status === 'PAID' ? 'Lunas' : 'Belum dibayar',
      ]),
    ]
    const isi = baris
      .map((b) => b.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', isi], { type: 'text/csv;charset=utf-8;' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'po-semua.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function ubahStatus(row: PoRowKategori, status: 'PAID' | 'UNPAID') {
    setSaving(row.id_pesanan)
    setError(null)
    const res = await fetch(`/api/orders/${row.id_pesanan}/po-${row.jenis}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, ...(row.jenis === 'lainnya' ? { id_vendor: row.nama_vendor } : {}) }),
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
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-muted-foreground">Pengadaan &amp; Dapur / Purchase Order Aqiqah</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-maroon">Purchase Order</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Riwayat semua purchase order aqiqah. Menandai lunas mencatat pengeluaran riil pembelian di buku kas
            cabang {rows[0]?.kota ?? 'ini'}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={ekspor} className={btnGhost}>
            <Download className="h-4 w-4" aria-hidden />
            Export Rekap
          </button>
          <Link href="/orders" className={btnMarun}>
            <Plus className="h-4 w-4" aria-hidden />
            Buat PO
          </Link>
        </div>
      </header>

      {error && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total PO Bulan Ini"
          value={`${stats.bulan.po} PO`}
          sub={`Nilai: ${fmtRp(stats.bulan.nilai)}`}
          icon={Lock}
          tone="brand"
        />
        <StatCard
          label="Belum Dibayar Vendor"
          value={`${stats.unpaid.po} PO`}
          sub={`Pending: ${fmtRp(stats.unpaid.nilai)}`}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Eksekusi Pekan Ini"
          value={`${stats.pekan} PO`}
          sub="Jadwal 7 hari ke depan"
          icon={CalendarDays}
          tone="sky"
        />
        <StatCard
          label="Sudah Lunas Cabang"
          value={`${stats.paid.po} PO`}
          sub={`Terbayar: ${fmtRp(stats.paid.nilai)}`}
          icon={CheckCircle2}
          tone="emerald"
        />
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
          {tabList.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => aturTab(t.id)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none ${
                tab === t.id ? 'bg-maroon text-white' : 'border border-input hover:bg-muted'
              }`}
            >
              {t.label} <span className="tabular-nums opacity-80">({t.jumlah})</span>
            </button>
          ))}
          <span className="ml-auto text-xs text-muted-foreground">
            Menampilkan {tampil.length} dari {tersaring.length} pesanan
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <div className="relative min-w-55 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              value={cari}
              onChange={(e) => {
                setCari(e.target.value)
                setHalaman(1)
              }}
              placeholder="Cari No. PO, Customer, Vendor, Kategori…"
              aria-label="Cari PO"
              className={`${inputCls} w-full pl-9`}
            />
          </div>
          <select
            value={vendor}
            onChange={(e) => {
              setVendor(e.target.value)
              setHalaman(1)
            }}
            aria-label="Filter vendor"
            className={inputCls}
          >
            <option value="">Semua Vendor</option>
            {vendors.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <select
            value={kategori}
            onChange={(e) => {
              setKategori(e.target.value)
              setHalaman(1)
            }}
            aria-label="Filter kategori PO"
            className={inputCls}
          >
            <option value="">Semua Kategori</option>
            {KATEGORI.map((k) => (
              <option key={k} value={k}>
                {LABEL[k]}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-275 text-[13px]">
            <thead>
              <tr className="border-y bg-muted/40 text-left text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                <th className="px-4 py-3">No. PO &amp; Tanggal</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Tgl. Eksekusi / Potong</th>
                <th className="px-4 py-3">Detail Customer &amp; Aqiqah</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Spesifikasi</th>
                <th className="px-4 py-3 text-right">Total Biaya (HPP)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((r) => {
                const lunas = r.status === 'PAID'
                const anak = r.jenis === 'lainnya' ? [] : daftarAnak(r)
                return (
                  <tr key={`${r.jenis}:${r.id}`} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-3 align-top font-semibold whitespace-nowrap tabular-nums">
                      {r.no_po ?? '-'}
                      <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">
                        Dibuat: {fmtDate(r.created_at)}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className="inline-flex items-center rounded-full border bg-muted/40 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap">
                        {LABEL[r.jenis]}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <span className="font-medium tabular-nums">{fmtDate(r.tgl_eksekusi)}</span>
                      <span className="mt-1 flex flex-wrap gap-1">
                        {labelHari(r.tgl_eksekusi) && (
                          <span className="rounded bg-emas/20 px-1.5 py-0.5 text-[11px] font-semibold text-[#8a6700]">
                            {labelHari(r.tgl_eksekusi)}
                          </span>
                        )}
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                          {r.jenis === 'hewan' ? 'Pemotongan' : 'Pengolahan'}
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className="font-medium">{r.nama_customer ?? '-'}</span>
                      {anak.map((a, i) => (
                        <span key={i} className="mt-0.5 block text-xs text-muted-foreground">
                          {a}
                        </span>
                      ))}
                      <span className="mt-0.5 block text-xs text-muted-foreground">{spesifikasi(r)}</span>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className="font-medium">{r.nama_vendor_label || '-'}</span>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap gap-1">
                        {r.items.map((it, i) => (
                          <span key={i} className="rounded-md border bg-muted/40 px-2 py-1 text-xs whitespace-nowrap">
                            {Number(it.qty) || 0}x {it.item}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right align-top whitespace-nowrap tabular-nums">
                      <span className="font-semibold">{fmtRp(totalBiaya(r))}</span>
                      <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">
                        {lunas ? 'Kas Cabang Keluar' : 'Harga Satuan Cabang'}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${PILL[r.status] ?? ''}`}
                      >
                        {lunas ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : <Lock className="h-3.5 w-3.5" aria-hidden />}
                        {lunas ? 'Lunas' : 'Belum Dibayar'}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" onClick={() => setCetak(r)} className={btnKecil}>
                          <Download className="h-3.5 w-3.5" aria-hidden />
                          Cetak
                        </button>
                        <button
                          type="button"
                          disabled={saving === r.id_pesanan}
                          onClick={() => ubahStatus(r, lunas ? 'UNPAID' : 'PAID')}
                          className={`${btnKecil} ${
                            lunas
                              ? 'text-maroon'
                              : 'border-emas bg-emas font-semibold text-maroon hover:bg-emas-hover'
                          }`}
                        >
                          {saving === r.id_pesanan ? (
                            'Menyimpan…'
                          ) : lunas ? (
                            <>
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                              Batal Lunas
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                              Tandai Lunas
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {!tampil.length && (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center">
                    <p className="text-base font-medium">Belum ada PO</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Buat PO dari tombol Cetak &amp; PO pada kartu pesanan.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground">
          <span>Menampilkan {tampil.length} dari {tersaring.length} pesanan</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setHalaman((h) => Math.max(1, h - 1))}
              disabled={halamanAman === 1}
              aria-label="Halaman sebelumnya"
              className="grid h-7 w-7 place-items-center rounded-md border hover:bg-muted disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            {Array.from({ length: totalHalaman }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setHalaman(n)}
                aria-current={halamanAman === n ? 'page' : undefined}
                className={`grid h-7 min-w-7 place-items-center rounded-md border px-1.5 tabular-nums ${
                  halamanAman === n ? 'bg-maroon text-white' : 'hover:bg-muted'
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
              className="grid h-7 w-7 place-items-center rounded-md border hover:bg-muted disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>

        {cetak && <PoDokumen key={`${cetak.jenis}:${cetak.id}`} jenis={cetak.jenis} data={cetak} onClose={() => setCetak(null)} />}

      <footer className="mt-6 border-t pt-4 text-center text-[11px] text-muted-foreground">
        Rumah Aqiqah Indonesia · Hak Cipta © PBRH Cabang {rows[0]?.kota ?? 'Bandung Raya'}
      </footer>
    </div>
  )
}
