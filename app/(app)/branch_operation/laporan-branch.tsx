'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { fmtDate, fmtNum, fmtRp, rentangHari, tanggalWib } from '@/lib/utils/format'
import {
  daftarBucket,
  hitungArusKas,
  hitungTagihanBelumDibayar,
  hitungTotal,
  kunciPeriode,
  labelBucket,
  num,
  persen,
  tanggal,
} from '@/lib/laporan'
import type {
  ArusKasBucket,
  BranchDetailRow,
  CoaOpt,
  ExpenseRow,
  LokasiOpt,
  PaketRow,
  PembayaranKasRow,
  Periode,
} from '@/lib/laporan'

export type {
  ArusKasBucket,
  BranchDetailRow,
  CoaOpt,
  ExpenseRow,
  LokasiOpt,
  PaketRow,
  PembayaranKasRow,
  Periode,
} from '@/lib/laporan'
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Download,
  Package,
  PieChart,
  Receipt,
  Star,
  Store,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

const STATUS_STYLE: Record<string, string> = {
  SELESAI: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  DIPROSES: 'border-amber-200 bg-amber-50 text-amber-700',
  PENDING: 'border-slate-200 bg-slate-100 text-slate-600',
  BATAL: 'border-red-200 bg-red-50 text-red-600',
}

const PRESET = [
  { v: '', l: 'Semua' },
  { v: '7', l: '7 Hari Terakhir' },
  { v: '30', l: '30 Hari Terakhir' },
  { v: 'bulan', l: 'Bulan Ini' },
] as const

const inputCls =
  'h-9 w-full rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'

const fmtTanggalPendek = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })

const csvCell = (v: string | number | null | undefined) =>
  `"${String(v ?? '').replace(/"/g, '""')}"`

// Grafik arus kas per periode (SVG, tanpa dependensi chart): bar naik/turun + garis bersih.
function GrafikArusKas({ data }: { data: ArusKasBucket[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 1200
  const H = 240
  const PL = 68
  const PR = 18
  const PT = 18
  const PB = 30
  const maks = Math.max(0, ...data.map((d) => Math.max(d.masuk, d.keluar, d.bersih)))
  const min = Math.min(0, ...data.map((d) => Math.min(d.bersih, -d.keluar)))
  // Langkah sumbu dari nilai bulat; label jadi bersih dan tidak ada label ganda.
  const NICE = [50000, 100000, 200000, 250000, 500000, 1000000, 2000000, 5000000, 10000000, 25000000, 50000000, 100000000]
  const span = Math.max(maks - min, 1)
  const langkah = NICE.find((s) => s * 5 >= span) ?? NICE[NICE.length - 1]
  let atas = Math.ceil(maks / langkah) * langkah
  const bawah = Math.floor(min / langkah) * langkah
  if (atas === bawah) atas = langkah * 5
  const y = (v: number) => PT + ((atas - v) / (atas - bawah)) * (H - PT - PB)
  const band = (W - PL - PR) / Math.max(1, data.length)
  const x = (i: number) => PL + band * (i + 0.5)
  const barW = Math.min(44, Math.max(3, band * 0.5))
  const garis: number[] = []
  for (let v = bawah; v <= atas; v += langkah) garis.push(v)

  const labelY = (v: number) => {
    const a = Math.abs(v)
    const f = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 1 })
    const s = a >= 1000000 ? `${f(a / 1000000)} jt` : a >= 1000 ? `${f(a / 1000)} rb` : `${a}`
    return `${v < 0 ? '-' : ''}Rp ${s}`
  }
  // Jangan render semua label tanggal (30 hari bertumpuk) — ambil sampel ~12 label.
  const langkahLabel = Math.max(1, Math.ceil(data.length / 12))
  const y0 = y(0)

  const hd = hover != null ? data[hover] : null
  const hx = hover != null ? x(hover) : 0
  const hy = hd ? y(hd.masuk) : 0
  const leftPct = Math.min(88, Math.max(12, (hx / W) * 100))
  const topPct = Math.max(4, (hy / H) * 100 - 2)

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full"
        role="img"
        aria-label="Grafik arus kas: kas masuk, kas keluar, dan perpindahan bersih"
        onMouseLeave={() => setHover(null)}
      >
        <title>Arus kas per periode: kas masuk, kas keluar, dan selisih bersih</title>
        {garis.map((v) => (
          <g key={v}>
            <line x1={PL} x2={W - PR} y1={y(v)} y2={y(v)} stroke="#e5e7eb" strokeWidth="1" />
            <text x={PL - 8} y={y(v) + 4} textAnchor="end" fontSize="10" fill="#9ca3af">
              {labelY(v)}
            </text>
          </g>
        ))}
        <line x1={PL} x2={W - PR} y1={y0} y2={y0} stroke="#6b7280" strokeDasharray="4 4" strokeWidth="1" />
        {data.map((d, i) => (
          <g key={d.key}>
            <rect
              x={x(i) - barW / 2}
              y={y(d.masuk)}
              width={barW}
              height={Math.max(0, y0 - y(d.masuk))}
              fill="#10b981"
              rx="1.5"
            />
            <rect
              x={x(i) - barW / 2}
              y={y0}
              width={barW}
              height={Math.max(0, y(-d.keluar) - y0)}
              fill="var(--brand)"
              rx="1.5"
            />
          </g>
        ))}
        {hover != null && (
          <line x1={hx} x2={hx} y1={PT} y2={H - PB} stroke="#9ca3af" strokeDasharray="3 3" strokeWidth="1" />
        )}
        <polyline
          points={data.map((d, i) => `${x(i)},${y(d.bersih)}`).join(' ')}
          fill="none"
          stroke="var(--emas)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {data.map((d, i) => (
          <circle
            key={`titik-${d.key}`}
            cx={x(i)}
            cy={y(d.bersih)}
            r={hover === i ? 4 : 2.5}
            fill="var(--emas)"
            stroke="#fff"
            strokeWidth="1.5"
          />
        ))}
        {hd && hover != null && (
          <g>
            <circle cx={x(hover)} cy={y(hd.masuk)} r="4" fill="#10b981" stroke="#fff" strokeWidth="1.5" />
            <circle cx={x(hover)} cy={y(-hd.keluar)} r="4" fill="var(--brand)" stroke="#fff" strokeWidth="1.5" />
          </g>
        )}
        {data.map((d, i) =>
          i % langkahLabel === 0 || i === data.length - 1 ? (
            <text key={d.key} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#9ca3af">
              {d.label}
            </text>
          ) : null,
        )}
        {data.map((d, i) => (
          <rect
            key={`hover-${d.key}`}
            x={PL + band * i}
            y={PT}
            width={band}
            height={H - PT - PB}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
          />
        ))}
      </svg>

      {hd && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-zinc-800/95 px-3 py-2 text-left text-xs text-white shadow-lg"
          style={{ left: `${leftPct}%`, top: `${topPct}%` }}
        >
          <p className="mb-1 font-semibold">{hd.judul}</p>
          <p className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm bg-emerald-400" /> Kas masuk · {fmtRp(hd.masuk)}
          </p>
          <p className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm" style={{ background: 'var(--brand)' }} /> Kas keluar · {fmtRp(hd.keluar)}
          </p>
          <p className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: 'var(--emas)' }} /> Bersih · {fmtRp(hd.bersih)}
          </p>
        </div>
      )}
    </div>
  )
}

// Grafik garis pendapatan per periode (SVG, tanpa dependensi chart).
function GrafikPendapatan({ data }: { data: { key: string; label: string; nilai: number }[] }) {
  const W = 900
  const H = 220
  const PL = 52
  const PR = 16
  const PT = 16
  const PB = 28
  const maks = Math.max(...data.map((d) => d.nilai), 0)
  const langkah = maks > 0 ? Math.ceil(maks / 3 / 200000) * 200000 : 200000
  const atasan = langkah * 4
  const x = (i: number) => PL + (i / Math.max(1, data.length - 1)) * (W - PL - PR)
  const y = (v: number) => PT + (1 - v / atasan) * (H - PT - PB)
  const garis = [0, 1, 2, 3, 4].map((i) => ({ v: langkah * i, y: y(langkah * i) }))
  const polyline = data.map((d, i) => `${x(i)},${y(d.nilai)}`).join(' ')
  const area =
    `M ${x(0)},${y(0)} L ` +
    data.map((d, i) => `${x(i)},${y(d.nilai)}`).join(' L ') +
    ` L ${x(data.length - 1)},${y(0)} Z`
  const labelY = (v: number) => {
    const f = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 1 })
    const s = v >= 1000000 ? `${f(v / 1000000)} jt` : v >= 1000 ? `${f(v / 1000)} rb` : `${v}`
    return `Rp ${s}`
  }
  // Jangan render semua label tanggal (30 hari bertumpuk) — ambil sampel ~12 label.
  const langkahLabel = Math.max(1, Math.ceil(data.length / 12))

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block h-auto w-full"
      role="img"
      aria-label="Grafik tren pendapatan per periode"
    >
      <defs>
        <linearGradient id="areaMarun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--brand)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {garis.map((g) => (
        <g key={g.v}>
          <line x1={PL} x2={W - PR} y1={g.y} y2={g.y} stroke="#e5e7eb" strokeWidth="1" />
          <text x={PL - 8} y={g.y + 4} textAnchor="end" fontSize="10" fill="#9ca3af">
            {labelY(g.v)}
          </text>
        </g>
      ))}
      <path d={area} fill="url(#areaMarun)" />
      <polyline
        points={polyline}
        fill="none"
        stroke="var(--brand)"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {data.map((d, i) =>
        i % langkahLabel === 0 || i === data.length - 1 ? (
          <text key={d.key} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#9ca3af">
            {d.label}
          </text>
        ) : null,
      )}
    </svg>
  )
}

export default function LaporanBranch({
  initialRows,
  expenses,
  lokasi,
  error,
  namaUser,
  statusMap,
  paketRows,
  coa,
  kasMasuk,
  lokasiOrder,
  role,
}: {
  initialRows: BranchDetailRow[]
  expenses: ExpenseRow[]
  lokasi: LokasiOpt[]
  error: string | null
  namaUser: string
  role: string
  statusMap: Record<string, string>
  paketRows: PaketRow[]
  coa: CoaOpt[]
  kasMasuk: PembayaranKasRow[]
  lokasiOrder: Record<string, string | null>
}) {
  const [dari, setDari] = useState('')
  const [sampai, setSampai] = useState('')
  const [cabang, setCabang] = useState('')
  const [preset, setPreset] = useState<'' | '7' | '30' | 'bulan'>('')
  const [pop, setPop] = useState(false)
  const [periode, setPeriode] = useState<Periode>('bulan')
  const [hal, setHal] = useState(1)
  const [tab, setTab] = useState<'ringkasan' | 'cabang' | 'paket' | 'labaRugi'>('ringkasan')

  const pilihPreset = (p: '' | '7' | '30' | 'bulan') => {
    setPreset(p)
    if (p === '7' || p === '30') {
      const r = rentangHari(Number(p))
      setDari(r.dari)
      setSampai(r.sampai)
      return
    }
    if (p === 'bulan') {
      const t = tanggalWib()
      setDari(`${t.slice(0, 7)}-01`)
      setSampai(t)
      return
    }
    setDari('')
    setSampai('')
  }

  const labelPill = preset
    ? PRESET.find((p) => p.v === preset)?.l
    : dari
      ? `${fmtTanggalPendek(dari)}${sampai && sampai !== dari ? ` – ${fmtTanggalPendek(sampai)}` : ''}`
      : 'Pilih rentang'

  const rows = useMemo(() => {
    return initialRows.filter((r) => {
      const tgl = tanggal(r.tanggal_transaksi)
      if (dari && tgl < dari) return false
      if (sampai && tgl > sampai) return false
      if (cabang && r.id_lokasi !== cabang) return false
      return true
    })
  }, [initialRows, dari, sampai, cabang])

  const total = useMemo(() => hitungTotal(rows), [rows])

  const totalPengeluaran = useMemo(() => {
    return expenses.reduce((sum, e) => {
      const tgl = tanggal(e.tanggal_pengeluaran)
      if (dari && tgl < dari) return sum
      if (sampai && tgl > sampai) return sum
      if (cabang && e.id_lokasi !== cabang) return sum
      return sum + num(e.amount)
    }, 0)
  }, [expenses, dari, sampai, cabang])

  const labaKotor = total.akrual - total.hpp
  const labaBersih = labaKotor - totalPengeluaran

  const namaLokasi = useMemo(() => new Map(lokasi.map((l) => [l.id_lokasi, l.nama])), [lokasi])

  const perCabang = useMemo(() => {
    const grup = new Map<string, BranchDetailRow[]>()
    for (const r of rows) {
      const k = r.id_lokasi ?? '—'
      const isi = grup.get(k)
      if (isi) isi.push(r)
      else grup.set(k, [r])
    }
    return [...grup.entries()]
      .map(([id, list]) => {
        const t = hitungTotal(list)
        const keluar = expenses.reduce((sum, e) => {
          if (e.id_lokasi !== id) return sum
          const tgl = tanggal(e.tanggal_pengeluaran)
          if (dari && tgl < dari) return sum
          if (sampai && tgl > sampai) return sum
          return sum + num(e.amount)
        }, 0)
        return {
          id,
          nama: list[0]?.nama_cabang ?? namaLokasi.get(id) ?? id,
          order: t.order,
          akrual: t.akrual,
          hpp: t.hpp,
          labaKotor: t.akrual - t.hpp,
          piutang: t.piutang,
          keluar,
          labaBersih: t.akrual - t.hpp - keluar,
        }
      })
      .sort((a, b) => b.akrual - a.akrual)
  }, [rows, expenses, dari, sampai, namaLokasi])

  const maksAkrual = perCabang.reduce((m, c) => Math.max(m, c.akrual), 0)
  const maksLaba = perCabang.reduce((m, c) => Math.max(m, c.labaBersih), 0)

  const namaCoaMap = useMemo(() => new Map(coa.map((c) => [c.id, c.nama_coa])), [coa])

  const labaRugi = useMemo(() => {
    const grup = new Map<
      string,
      { nama: string; pendapatan: number; hpp: number; pengeluaran: number }
    >()
    const ensure = (key: string, nama: string) => {
      let g = grup.get(key)
      if (!g) {
        g = { nama, pendapatan: 0, hpp: 0, pengeluaran: 0 }
        grup.set(key, g)
      }
      return g
    }
    for (const r of rows) {
      const key = r.nama_coa ?? r.kode_coa ?? 'Tanpa COA'
      const g = ensure(key, key)
      g.pendapatan += num(r.total_transaksi)
      g.hpp += num(r.total_hpp)
    }
    for (const e of expenses) {
      const tgl = tanggal(e.tanggal_pengeluaran)
      if (dari && tgl < dari) continue
      if (sampai && tgl > sampai) continue
      if (cabang && e.id_lokasi !== cabang) continue
      const nama = e.coa_id ? (namaCoaMap.get(e.coa_id) ?? 'COA tidak dikenal') : 'Tanpa COA'
      const g = ensure(nama, nama)
      g.pengeluaran += num(e.amount)
    }
    return [...grup.values()]
      .map((g) => ({
        ...g,
        labaKotor: g.pendapatan - g.hpp,
        labaBersih: g.pendapatan - g.hpp - g.pengeluaran,
      }))
      .sort((a, b) => b.pendapatan - a.pendapatan || b.pengeluaran - a.pengeluaran)
  }, [rows, expenses, dari, sampai, cabang, namaCoaMap])

  const perPaket = useMemo(() => {
    const grup = new Map<string, { dibeli: number; qty: number; pendapatan: number }>()
    for (const p of paketRows) {
      const tgl = tanggal(p.tanggal_transaksi)
      if (dari && tgl < dari) continue
      if (sampai && tgl > sampai) continue
      if (cabang && p.id_lokasi !== cabang) continue
      const nama = p.nama_item || 'Tanpa nama'
      const isi = grup.get(nama) ?? { dibeli: 0, qty: 0, pendapatan: 0 }
      isi.dibeli += 1
      isi.qty += num(p.qty)
      isi.pendapatan += num(p.qty) * num(p.harga_satuan)
      grup.set(nama, isi)
    }
    const list = [...grup.entries()]
      .map(([nama, v]) => ({ nama, ...v }))
      .sort((a, b) => b.dibeli - a.dibeli || b.pendapatan - a.pendapatan)
    return {
      list,
      total: list.reduce((s, p) => s + p.pendapatan, 0),
      maks: list.reduce((m, p) => Math.max(m, p.dibeli), 0),
    }
  }, [paketRows, dari, sampai, cabang])

  // Periode sama sebelum rentang terpilih (untuk catatan % perubahan).
  const periodeLalu = useMemo(() => {
    if (!dari) return null
    const awal = new Date(`${dari}T00:00:00Z`)
    const akhir = sampai ? new Date(`${sampai}T00:00:00Z`) : new Date(`${dari}T00:00:00Z`)
    const panjang = Math.max(1, Math.round((akhir.getTime() - awal.getTime()) / 86400000) + 1)
    const pAwal = new Date(awal)
    pAwal.setUTCDate(pAwal.getUTCDate() - panjang)
    const pAkhir = new Date(awal)
    pAkhir.setUTCDate(pAkhir.getUTCDate() - 1)
    return { dari: pAwal.toISOString().slice(0, 10), sampai: pAkhir.toISOString().slice(0, 10) }
  }, [dari, sampai])

  const totalLalu = useMemo(() => {
    if (!periodeLalu) return null
    return hitungTotal(
      initialRows.filter((r) => {
        const tgl = tanggal(r.tanggal_transaksi)
        return tgl >= periodeLalu.dari && tgl <= periodeLalu.sampai && (!cabang || r.id_lokasi === cabang)
      }),
    )
  }, [initialRows, periodeLalu, cabang])

  const pengeluaranLalu = useMemo(() => {
    if (!periodeLalu) return null
    return expenses.reduce((sum, e) => {
      const tgl = tanggal(e.tanggal_pengeluaran)
      if (tgl < periodeLalu.dari || tgl > periodeLalu.sampai) return sum
      if (cabang && e.id_lokasi !== cabang) return sum
      return sum + num(e.amount)
    }, 0)
  }, [expenses, periodeLalu, cabang])

  const akrualLaluCabang = useMemo(() => {
    const map = new Map<string, number>()
    if (!periodeLalu) return map
    const grup = new Map<string, BranchDetailRow[]>()
    for (const r of initialRows) {
      const tgl = tanggal(r.tanggal_transaksi)
      if (tgl < periodeLalu.dari || tgl > periodeLalu.sampai) continue
      if (cabang && r.id_lokasi !== cabang) continue
      const k = r.id_lokasi ?? '—'
      const isi = grup.get(k)
      if (isi) isi.push(r)
      else grup.set(k, [r])
    }
    for (const [k, list] of grup) map.set(k, hitungTotal(list).akrual)
    return map
  }, [initialRows, periodeLalu, cabang])

  const catatan = (sekarang: number, lalu: number | null) => {
    if (lalu == null) return { teks: 'Isi tanggal untuk membandingkan', naik: null as boolean | null }
    return persen(sekarang, lalu)
  }

  const kartu: { label: string; nilai: number; icon: LucideIcon; catatan: { teks: string; naik: boolean | null } }[] = [
    { label: 'Pendapatan Akrual', nilai: total.akrual, icon: TrendingUp, catatan: catatan(total.akrual, totalLalu?.akrual ?? null) },
    { label: 'Realisasi Pembayaran', nilai: total.realisasi, icon: Wallet, catatan: { teks: `Piutang ${fmtRp(total.piutang)}`, naik: null } },
    { label: 'Total HPP', nilai: total.hpp, icon: PieChart, catatan: catatan(total.hpp, totalLalu?.hpp ?? null) },
    { label: 'Pengeluaran Operasional', nilai: totalPengeluaran, icon: Receipt, catatan: { teks: 'Periode terfilter', naik: null } },
    { label: 'Laba Kotor', nilai: labaKotor, icon: TrendingUp, catatan: catatan(labaKotor, totalLalu ? totalLalu.akrual - totalLalu.hpp : null) },
    {
      label: 'Laba Bersih',
      nilai: labaBersih,
      icon: Star,
      catatan: catatan(labaBersih, totalLalu ? totalLalu.akrual - totalLalu.hpp - (pengeluaranLalu ?? 0) : null),
    },
  ]

  const dataArusKas = useMemo(
    () =>
      hitungArusKas({
        pembayaran: kasMasuk,
        expenses,
        lokasiOrder,
        cabang,
        periode,
        akhir: sampai || tanggalWib(),
      }),
    [kasMasuk, expenses, lokasiOrder, cabang, periode, sampai],
  )

  const tagihan = useMemo(
    () => hitungTagihanBelumDibayar(rows, statusMap, tanggalWib()),
    [rows, statusMap],
  )

  const dataGrafik = useMemo(() => {
    const buckets = daftarBucket(periode, sampai || tanggalWib())
    const setBucket = new Set(buckets)
    const perOrder = new Map<string, number>()
    for (const r of rows) {
      const b = kunciPeriode(r.tanggal_transaksi, periode)
      if (!setBucket.has(b)) continue
      const k = `${r.id_pesanan}|${b}`
      if (!perOrder.has(k)) perOrder.set(k, num(r.nominal_total))
    }
    const perBucket = new Map<string, number>()
    for (const [k, v] of perOrder) {
      const b = k.split('|')[1]
      perBucket.set(b, (perBucket.get(b) ?? 0) + v)
    }
    return buckets.map((key) => ({
      key,
      label: labelBucket(key, periode).label,
      nilai: perBucket.get(key) ?? 0,
    }))
  }, [rows, sampai, periode])

  const insight = useMemo(() => {
    const tertinggi = dataGrafik.reduce(
      (a, d) => (d.nilai > a.nilai ? d : a),
      { key: '', label: '', nilai: 0 },
    )
    const perProduk = new Map<string, number>()
    for (const r of rows) {
      const n = r.nama_produk ?? 'Lainnya'
      perProduk.set(n, (perProduk.get(n) ?? 0) + num(r.qty))
    }
    const [produk, qty] = [...perProduk.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['—', 0]
    const cabangAktif = new Set(rows.map((r) => r.id_lokasi)).size
    return { tertinggi, produk, qty, cabangAktif, cabangTotal: lokasi.length }
  }, [dataGrafik, rows, lokasi])

  const terurut = useMemo(
    () =>
      [...rows].sort((a, b) =>
        String(b.tanggal_transaksi ?? '').localeCompare(String(a.tanggal_transaksi ?? '')),
      ),
    [rows],
  )
  const perHalaman = 5
  const totalHal = Math.max(1, Math.ceil(terurut.length / perHalaman))
  const halAktif = Math.min(hal, totalHal)
  const halRows = terurut.slice((halAktif - 1) * perHalaman, halAktif * perHalaman)

  function unduhCsv() {
    const header = [
      'ID Order',
      'Cabang',
      'Closer',
      'Jabatan',
      'Customer',
      'Telpon',
      'Kategori Transaksi',
      'Tanggal Input',
      'Tanggal Transaksi',
      'Tanggal Kirim',
      'Nama Produk',
      'COA',
      'Produk Kategori',
      'Diskon',
      'Nominal Total',
      'Nominal Bayar',
      'Jenis Pembayaran',
      //'Status Pembayaran',
      'Tipe Pembayaran',
      'SIC',
      'Kategori SIC',
      'Harga Jual',
      'Qty',
      'Total Transaksi',
      'HPP Satuan',
      'Total HPP',
    ]
    const baris = rows.map((r) =>
      [
        r.id_pesanan,
        r.nama_cabang ?? r.id_lokasi,
        r.closer_nama ?? '',
        r.closer_jabatan ?? '',
        r.nama_customer ?? '',
        r.no_hp ?? '',
        r.varian ?? 'Aqiqah',
        tanggal(r.tanggal_input),
        tanggal(r.tanggal_transaksi),
        tanggal(r.tanggal_kirim),
        r.nama_produk ?? '',
        r.nama_coa ?? r.kode_coa ?? '',
        r.produk_kategori ?? '',
        num(r.diskon),
        num(r.nominal_total),
        num(r.nominal_bayar),
        r.tipe_pembayaran ?? '',
        //r.status_bayar ?? '',
        r.metode_pembayaran ?? '',
        r.sumber_informasi ?? '',
        r.kategori_sic ?? '',
        num(r.harga_produk),
        num(r.qty),
        num(r.total_transaksi),
        num(r.hpp_satuan),
        num(r.total_hpp),
      ].map(csvCell),
    )
    const csv = '\uFEFF' + [header.map(csvCell), ...baris].map((b) => b.join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `branch-operation-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const TABS = [
    { v: 'ringkasan', l: 'Ringkasan' },
    { v: 'cabang', l: 'Per Cabang' },
    { v: 'paket', l: 'Paket Terlaris' },
    { v: 'labaRugi', l: 'Laba Rugi (COA)' },
  ] as const

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-3xl font-semibold tracking-[-0.03em] text-maroon">
            Selamat datang, {namaUser}! <span aria-hidden>👋</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Berikut ringkasan operasional cabang Anda hari ini.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setPop((v) => !v)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-input bg-white px-3 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
            >
              <CalendarDays size={15} className="text-brand" />
              {labelPill}
              <ChevronDown size={15} className="text-muted-foreground" />
            </button>
            {pop && (
              <>
                <button
                  type="button"
                  aria-label="Tutup pilihan rentang"
                  onClick={() => setPop(false)}
                  className="fixed inset-0 z-10 cursor-default"
                />
                <div className="absolute right-0 z-20 mt-1.5 w-52 overflow-hidden rounded-xl border bg-white p-1 shadow-lg">
                  {PRESET.map((p) => (
                    <button
                      key={p.l}
                      type="button"
                      onClick={() => {
                        pilihPreset(p.v)
                        setPop(false)
                      }}
                      className={`flex w-full items-center rounded-lg px-3 py-2 text-left text-sm hover:bg-muted ${
                        preset === p.v ? 'font-semibold text-brand' : ''
                      }`}
                    >
                      {p.l}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={unduhCsv}
            disabled={!rows.length}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand px-3 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            <Download size={15} />
            Unduh Laporan
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          Gagal memuat laporan: {error}
        </p>
      )}

      <div
        role="tablist"
        aria-label="Tab laporan branch operation"
        className="-mx-1 flex gap-1 overflow-x-auto px-1 sm:mx-0 sm:px-0"
      >
        {TABS.map((t) => {
          const aktif = tab === t.v
          return (
            <button
              key={t.v}
              type="button"
              role="tab"
              aria-selected={aktif}
              onClick={() => setTab(t.v)}
              className={`inline-flex h-10 shrink-0 items-center rounded-full px-3.5 text-[14px] whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none ${
                aktif
                  ? 'bg-brand font-semibold text-white shadow-sm'
                  : 'font-medium text-muted-foreground hover:bg-maroon/5 hover:text-maroon'
              }`}
            >
              {t.l}
            </button>
          )
        })}
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-0">
          <label className="min-w-40">
            <span className="mb-1 block text-xs text-muted-foreground">Dari tanggal transaksi</span>
            <input
              type="date"
              value={dari}
              onChange={(e) => {
                setDari(e.target.value)
                setPreset('')
              }}
              className={inputCls}
            />
          </label>
          <label className="min-w-40">
            <span className="mb-1 block text-xs text-muted-foreground">Sampai tanggal transaksi</span>
            <input
              type="date"
              value={sampai}
              onChange={(e) => {
                setSampai(e.target.value)
                setPreset('')
              }}
              className={inputCls}
            />
          </label>
          <label className="min-w-44">
            <span className="mb-1 block text-xs text-muted-foreground">Cabang</span>
            <select
              value={cabang}
              onChange={(e) => setCabang(e.target.value)}
              className={inputCls}
            >
              <option value="">Semua cabang</option>
              {lokasi.map((l) => (
                <option key={l.id_lokasi} value={l.id_lokasi}>
                  {l.nama}
                </option>
              ))}
            </select>
          </label>
        </CardContent>
      </Card>

      {tab === 'ringkasan' && (
      <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {kartu.map((k) => (
          <div key={k.label} className="rounded-2xl border border-brand/10 bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{k.label}</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-maroon tabular-nums">
                  {fmtRp(k.nilai)}
                </p>
                <p
                  className={`mt-1 text-xs ${
                    k.catatan.naik == null
                      ? 'text-muted-foreground'
                      : k.catatan.naik
                        ? 'text-emerald-600'
                        : 'text-red-600'
                  }`}
                >
                  {k.catatan.teks}
                </p>
              </div>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <k.icon size={18} />
              </span>
            </div>
          </div>
        ))}
      </div>

      {role === 'finance' ? (
        <div className="space-y-4">
          <Card className="py-0">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
            <div>
              <h2 className="text-lg font-semibold text-brand">Arus Kas</h2>
              <p className="text-xs text-muted-foreground">
                Kas masuk dan kas keluar per periode; garis = selisih (masuk − keluar).
              </p>
            </div>
            <select
              value={periode}
              onChange={(e) => setPeriode(e.target.value as Periode)}
              aria-label="Periode grafik"
              className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
            >
              <option value="hari">Harian</option>
              <option value="bulan">Bulanan</option>
              <option value="kuartal">Kuartal</option>
              <option value="tahun">Tahunan</option>
            </select>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="mb-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-emerald-500" /> Kas masuk
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ background: 'var(--brand)' }} /> Kas keluar
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4" style={{ background: 'var(--emas)' }} /> Bersih (masuk − keluar)
              </span>
            </div>
            <GrafikArusKas data={dataArusKas} />
          </CardContent>
          </Card>

          <Card className="py-0">
            <CardHeader className="px-4 pt-4">
              <h2 className="text-lg font-semibold text-brand">Tagihan Pelanggan</h2>
              <p className="text-xs text-muted-foreground">
                Order belum lunas (non-BATAL). Jatuh tempo memakai proksi tanggal kirim.
              </p>
            </CardHeader>
            <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-brand/10 bg-white p-4">
                <p className="text-sm text-muted-foreground">Belum dibayar</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-maroon tabular-nums">
                  {fmtRp(tagihan.belumNominal)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{fmtNum(tagihan.belumCount)} order</p>
              </div>
              <div className="rounded-2xl border border-brand/10 bg-white p-4">
                <p className="text-sm text-muted-foreground">Jatuh tempo (proksi tanggal kirim)</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-maroon tabular-nums">
                  {fmtRp(tagihan.tempoNominal)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{fmtNum(tagihan.tempoCount)} order</p>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-3">
          <Card className="py-0 lg:col-span-2">
            <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
              <h2 className="text-lg font-semibold text-brand">Tren Pendapatan</h2>
              <select
                value={periode}
                onChange={(e) => setPeriode(e.target.value as Periode)}
                aria-label="Periode grafik"
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
              >
                <option value="hari">Harian</option>
                <option value="bulan">Bulanan</option>
                <option value="kuartal">Kuartal</option>
                <option value="tahun">Tahunan</option>
              </select>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <GrafikPendapatan data={dataGrafik} />
            </CardContent>
          </Card>

          <Card className="py-0 lg:col-span-1">
            <CardHeader className="px-4 pt-4">
              <h2 className="text-lg font-semibold text-brand">Insight Operasional</h2>
            </CardHeader>
            <CardContent className="space-y-4 p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
                  <TrendingUp size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">Pendapatan tertinggi</p>
                  <p className="text-xs text-muted-foreground">
                    {insight.tertinggi.nilai > 0
                      ? `${insight.tertinggi.label} · ${fmtRp(insight.tertinggi.nilai)}`
                      : 'Belum ada data'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
                  <Package size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">Produk terlaris</p>
                  <p className="text-xs text-muted-foreground">
                    {insight.produk} ({fmtNum(insight.qty)})
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
                  <Store size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">Cabang aktif</p>
                  <p className="text-xs text-muted-foreground">
                    {insight.cabangTotal > 0 && insight.cabangAktif >= insight.cabangTotal
                      ? 'Semua cabang beroperasi normal'
                      : `${insight.cabangAktif} dari ${insight.cabangTotal} cabang beroperasi`}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {terurut.length ? (
        <Card className="py-0">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
            <h2 className="text-lg font-semibold text-brand">Transaksi Terbaru</h2>
            <Link
              href="/orders"
              className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
            >
              Lihat semua <ArrowRight size={14} />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-105 overflow-auto">
              <table className="w-full text-left text-[13px] tabular-nums">
                <thead className="sticky top-0 z-10 bg-card">
                  <tr className="border-b bg-maroon/5 text-xs tracking-wide text-muted-foreground uppercase">
                    <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Tanggal</th>
                    <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">ID Order</th>
                    <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Cabang</th>
                    <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Customer</th>
                    <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Produk</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Qty</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Harga Jual</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">HPP Satuan</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Pendapatan</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Total HPP</th>
                    <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Laba Kotor</th>
                    <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {halRows.map((r, i) => {
                    const status = statusMap[r.id_pesanan]
                    return (
                      <tr key={`${r.id_pesanan}-${r.id_baris}-${r.kode_coa ?? ''}-${i}`} className="border-b odd:bg-muted/20 hover:bg-muted/50">
                        <td className="px-3 py-2.5 whitespace-nowrap">{fmtDate(r.tanggal_transaksi)}</td>
                        <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">{r.id_pesanan}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {r.nama_cabang ?? namaLokasi.get(r.id_lokasi) ?? r.id_lokasi}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{r.nama_customer ?? '—'}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{r.nama_produk ?? '—'}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtNum(num(r.qty))}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(num(r.harga_produk))}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {fmtRp(num(r.qty) > 0 ? num(r.total_hpp) / num(r.qty) : 0)}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(num(r.total_transaksi))}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(num(r.total_hpp))}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {fmtRp(num(r.total_transaksi) - num(r.total_hpp))}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex h-7 items-center rounded-full border px-2.5 text-xs font-semibold ${
                              STATUS_STYLE[status] ?? 'border-input bg-muted text-muted-foreground'
                            }`}
                          >
                            {status ?? '—'}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-sm text-muted-foreground">
              <span>
                Menampilkan {halRows.length ? (halAktif - 1) * perHalaman + 1 : 0}–
                {(halAktif - 1) * perHalaman + halRows.length} dari {terurut.length} transaksi
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={halAktif <= 1}
                  onClick={() => setHal(halAktif - 1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border hover:bg-muted disabled:opacity-40"
                  aria-label="Halaman sebelumnya"
                >
                  ‹
                </button>
                {[...Array(totalHal).keys()].map((i) => (
                  <button
                    key={i + 1}
                    type="button"
                    onClick={() => setHal(i + 1)}
                    className={`h-8 w-8 rounded-lg text-sm ${
                      halAktif === i + 1
                        ? 'bg-brand font-semibold text-white'
                        : 'border hover:bg-muted'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={halAktif >= totalHal}
                  onClick={() => setHal(halAktif + 1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border hover:bg-muted disabled:opacity-40"
                  aria-label="Halaman berikutnya"
                >
                  ›
                </button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="px-4 py-10 text-center">
            <p className="text-lg font-medium">Belum ada data laporan</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Data muncul setelah ada order dan pembayaran pada periode terpilih.
            </p>
          </CardContent>
        </Card>
      )}
      </>
      )}

      {tab === 'cabang' && (
        <Card className="py-0">
          <CardHeader className="px-4 pt-4">
            <h2 className="text-lg font-semibold text-brand">Per Cabang</h2>
            <p className="text-xs text-muted-foreground">
              Laba bersih = laba kotor − pengeluaran operasional cabang.
            </p>
          </CardHeader>
          <CardContent className="p-0">
            {perCabang.length ? (
              <div className="overflow-auto">
                <table className="w-full text-left text-[13px] tabular-nums">
                  <thead>
                    <tr className="border-b bg-maroon/5 text-xs tracking-wide text-muted-foreground uppercase">
                      <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Cabang</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Order</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Akrual</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">vs Lalu</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">HPP</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Laba Kotor</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Margin</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Pengeluaran</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Piutang</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Laba Bersih</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perCabang.map((c) => {
                      const lalu = akrualLaluCabang.get(c.id)
                      const ubah = lalu && lalu > 0 ? ((c.akrual - lalu) / lalu) * 100 : null
                      return (
                        <tr key={c.id} className="border-b odd:bg-muted/20 hover:bg-muted/50">
                          <td className="px-3 py-2.5 whitespace-nowrap">{c.nama}</td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtNum(c.order)}</td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <span className="block">{fmtRp(c.akrual)}</span>
                            <span className="mt-1 ml-auto block h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                              <span
                                className="block h-full rounded-full bg-brand"
                                style={{ width: `${maksAkrual ? (c.akrual / maksAkrual) * 100 : 0}%` }}
                              />
                            </span>
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right whitespace-nowrap ${
                              ubah == null ? 'text-muted-foreground' : ubah >= 0 ? 'text-emerald-600' : 'text-red-600'
                            }`}
                            title={lalu ? `Periode lalu ${fmtRp(lalu)}` : undefined}
                          >
                            {ubah == null ? '—' : `${ubah >= 0 ? '↑' : '↓'} ${Math.abs(ubah).toFixed(1)}%`}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(c.hpp)}</td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(c.labaKotor)}</td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {c.akrual ? `${((c.labaKotor / c.akrual) * 100).toFixed(1)}%` : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(c.keluar)}</td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(c.piutang)}</td>
                          <td
                            className={`px-3 py-2.5 text-right font-semibold whitespace-nowrap ${
                              c.labaBersih < 0 ? 'text-red-600' : 'text-emerald-700'
                            }`}
                          >
                            <span className="block">{fmtRp(c.labaBersih)}</span>
                            <span className="mt-1 ml-auto block h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                              <span
                                className={`block h-full rounded-full ${
                                  c.labaBersih < 0 ? 'bg-red-400' : 'bg-emerald-500'
                                }`}
                                style={{
                                  width: `${
                                    maksLaba > 0 ? (Math.max(0, c.labaBersih) / maksLaba) * 100 : 0
                                  }%`,
                                }}
                              />
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t bg-maroon/5 font-semibold">
                      <td className="px-3 py-2.5">Total</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {fmtNum(perCabang.reduce((s, c) => s + c.order, 0))}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {fmtRp(perCabang.reduce((s, c) => s + c.akrual, 0))}
                      </td>
                      <td className="px-3 py-2.5" />
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {fmtRp(perCabang.reduce((s, c) => s + c.hpp, 0))}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {fmtRp(perCabang.reduce((s, c) => s + c.labaKotor, 0))}
                      </td>
                      <td className="px-3 py-2.5" />
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {fmtRp(perCabang.reduce((s, c) => s + c.keluar, 0))}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {fmtRp(perCabang.reduce((s, c) => s + c.piutang, 0))}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {fmtRp(perCabang.reduce((s, c) => s + c.labaBersih, 0))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                Belum ada data pada periode terpilih.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'labaRugi' && (
        <Card className="py-0">
          <CardHeader className="px-4 pt-4">
            <h2 className="text-lg font-semibold text-brand">Laba Rugi per COA</h2>
            <p className="text-xs text-muted-foreground">
              Pendapatan & HPP dari order_line_components (per COA), pengeluaran dari pengeluaran operasional cabang.
              Sesuai Pattern A: setiap komponen pendapatan teridentifikasi.
            </p>
          </CardHeader>
          <CardContent className="p-0">
            {labaRugi.length ? (
              <div className="overflow-auto">
                <table className="w-full text-left text-[13px] tabular-nums">
                  <thead>
                    <tr className="border-b bg-maroon/5 text-xs tracking-wide text-muted-foreground uppercase">
                      <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">COA / Akun</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Pendapatan</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">HPP</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Laba Kotor</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Pengeluaran</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Laba Bersih</th>
                    </tr>
                  </thead>
                  <tbody>
                    {labaRugi.map((g) => (
                      <tr key={g.nama} className="border-b odd:bg-muted/20 hover:bg-muted/50">
                        <td className="px-3 py-2.5 whitespace-nowrap font-medium">{g.nama}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(g.pendapatan)}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(g.hpp)}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(g.labaKotor)}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(g.pengeluaran)}</td>
                        <td
                          className={`px-3 py-2.5 text-right font-semibold whitespace-nowrap ${
                            g.labaBersih < 0 ? 'text-red-600' : 'text-emerald-700'
                          }`}
                        >
                          {fmtRp(g.labaBersih)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t bg-maroon/5 font-semibold">
                      <td className="px-3 py-2.5">Total</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {fmtRp(labaRugi.reduce((s, g) => s + g.pendapatan, 0))}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {fmtRp(labaRugi.reduce((s, g) => s + g.hpp, 0))}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {fmtRp(labaRugi.reduce((s, g) => s + g.labaKotor, 0))}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {fmtRp(labaRugi.reduce((s, g) => s + g.pengeluaran, 0))}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {fmtRp(labaRugi.reduce((s, g) => s + g.labaBersih, 0))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                Belum ada data pada periode terpilih.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'paket' && (
        <Card className="py-0">
          <CardHeader className="px-4 pt-4">
            <h2 className="text-lg font-semibold text-brand">Paket Terlaris</h2>
            <p className="text-xs text-muted-foreground">
              Paket yang paling sering dibeli pada periode terpilih (order batal tidak dihitung).
            </p>
          </CardHeader>
          <CardContent className="p-0">
            {perPaket.list.length ? (
              <div className="overflow-auto">
                <table className="w-full text-left text-[13px] tabular-nums">
                  <thead>
                    <tr className="border-b bg-maroon/5 text-xs tracking-wide text-muted-foreground uppercase">
                      <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">#</th>
                      <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Paket</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Dibeli</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Qty</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium whitespace-nowrap">Pendapatan</th>
                      <th scope="col" className="px-3 py-3 font-medium whitespace-nowrap">Kontribusi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perPaket.list.map((p, i) => (
                      <tr key={p.nama} className="border-b odd:bg-muted/20 hover:bg-muted/50">
                        <td className="px-3 py-2.5 text-muted-foreground">{i + 1}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-medium">{p.nama}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtNum(p.dibeli)}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtNum(p.qty)}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">{fmtRp(p.pendapatan)}</td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-brand"
                                style={{ width: `${perPaket.maks ? (p.dibeli / perPaket.maks) * 100 : 0}%` }}
                              />
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {perPaket.total ? `${((p.pendapatan / perPaket.total) * 100).toFixed(1)}%` : '—'}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                Belum ada pembelian paket pada periode terpilih.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
