'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Clock3,
  Copy,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  Printer,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react'
import { ORDER_STATUS } from '@/lib/orders/status'
import { tenggatLabel, hariWIB, sudahH1, waMeLink, ekorOrderLine, STATUS_LABEL, type StatusClosing } from '@/lib/closing'
import { fmtDate, fmtNum, fmtRp } from '@/lib/utils/format'
import type { PembayaranRow, Tagihan } from '@/lib/payments/types'
import type { JenisPoTampil, PoData } from '@/lib/po'
import { jenisPoTersedia, satuanQty } from '@/lib/hpp-types'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import PanelBayar from './_components/panel-bayar'
import KonfirmasiHapusOrders from './_components/konfirmasi-hapus-orders'
import SuratOrder, { type SuratAnak } from './_components/surat-order'
import PoDokumen from './_components/po-dokumen'

export type OrderOlahan = { nama_olahan: string; kategori: string }
export type OrderLineComponent = {
  nama_komponen: string
  kategori_komponen: string
  qty: number
  harga_satuan: number
  hpp_satuan: number
}

export type OrderLine = {
  id_baris: string
  nama_item: string
  kategori: string
  jenis_baris?: string | null
  qty: number
  harga_satuan: number
  hpp_satuan?: number
  hpp_total?: number
  order_line_components?: OrderLineComponent[]
  order_olahan?: OrderOlahan[]
  paket?: { tipe: string | null; anak: string | null; porsi: number | null; jenis: string | null; jumlah_hewan: number | null } | null
}

export type OrderClosing = {
  id: string | number
  nama_customer: string
  no_hp: string
  email_customer?: string | null
  alamat: string
  jenis_customer?: string | null
  sic_mappings?:
    | { sumber_informasi: string }
    | { sumber_informasi: string }[]
    | null
} | null

export type OrderItem = {
  sku: string
  qty: number
  nama_barang: string
}

export type OrderRow = {
  id_pesanan: number
  id_lokasi: string | null
  status: string | null
  tipe_pembayaran: string | null
  metode_pembayaran: string | null
  harga_final: number | null
  qty: number | null
  diskon: number | null
  jadwal_kirim: string | null
  waktu_tiba: string | null
  waktu_penyembelihan: string | null
  tanggal_transaksi: string | null
  created_at: string
  closer_id: string
  closer_nama?: string | null
  stok_dilepas_at?: string | null
  stok_rilis_error?: string | null
  closing: OrderClosing
  order_lines: OrderLine[]
  order_items: OrderItem[]
}

const PILL_ORDER: Record<string, string> = {
  'BELUM DIPROSES': 'border-pink-300 bg-pink-50 text-pink-700',
  DIPROSES: 'border-emas/70 bg-emas/15 text-maroon',
  SELESAI:  'border-hijau/70 bg-hijau/15 text-[#050505]',
  BATAL:    'border-red-300 bg-red-50 text-red-700',
}

const labelStatus = (s: string) => STATUS_LABEL[s as StatusClosing] ?? s

// Status pembayaran: dibedakan tegas (lunas vs belum) lewat warna + label + ikon.
const PILL_BAYAR: Record<string, string> = {
  LUNAS:       'border-emerald-700 bg-emerald-700 text-white',
  ON_PROGRESS: 'border-emas bg-emas text-maroon',
  BELUM_BAYAR: 'border-brand/50 bg-white text-brand',
}

const LABEL_BAYAR: Record<string, string> = {
  LUNAS: 'Lunas',
  ON_PROGRESS: 'Belum lunas',
  BELUM_BAYAR: 'Belum bayar',
}

// Badge jatuh tempo (datar, formal - sama seperti kartu Closing).
const PILL_TENGGAT: Record<string, string> = {
  now:  'border-emas bg-emas text-maroon',
  late: 'border-red-500 bg-red-500 text-white',
  soon: 'border-emas/70 bg-emas/15 text-maroon',
  none: 'border-input bg-muted text-muted-foreground',
}

const OLAHAN_LABEL: Record<string, string> = {
  OLAHAN_DAGING: 'daging',
  OLAHAN_TULANG_JEROAN: 'tulang/jeroan',
  OLAHAN_TUMIS: 'tumis',
  OLAHAN_AYAM: 'ayam',
  OLAHAN_TELUR: 'telur',
}

// Menu "Cetak & PO": urutan mengikuti mockup, isi disaring per order.
const PO_MENU: { jenis: JenisPoTampil; label: string; Icon: typeof Truck }[] = [
  { jenis: 'hewan', label: 'PO Hewan', Icon: Truck },
  { jenis: 'masak', label: 'PO Masak', Icon: ChefHat },
  { jenis: 'lainnya', label: 'PO Lainnya', Icon: Package },
]

const paketOf = (li: OrderLine) =>
  Array.isArray(li.paket) ? (li.paket[0] ?? null) : (li.paket ?? null)

// Ekor per baris (untuk rincian expand).
const ekorBaris = ekorOrderLine

const fmtPaket = (li: OrderLine) => {
  const p = paketOf(li)
  if (!p) return null
  const parts = [
    p.tipe ? `Tipe ${p.tipe}` : null,
    p.porsi ? `${p.porsi} porsi` : null,
    p.anak,
    p.jenis
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : null
}

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 text-sm font-semibold text-maroon">
      <span className="size-1.5 shrink-0 rounded-full bg-emas" aria-hidden />
      {children}
    </h3>
  )
}

// Pill filter tanggal: kalender dibuka lewat showPicker() saat pill diklik,
// karena input date transparan tidak membuka picker di semua browser.
function FilterTanggal({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  function bukaKalender() {
    const el = inputRef.current
    if (!el) return
    try {
      if (typeof el.showPicker === 'function') el.showPicker()
      else el.focus()
    } catch {
      el.focus()
    }
  }

  return (
    <div className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-input bg-card px-3 text-sm shadow-sm hover:bg-muted/40 focus-within:ring-2 focus-within:ring-emas">
      <button
        type="button"
        onClick={bukaKalender}
        aria-label={`Pilih ${label}`}
        className="inline-flex min-w-0 items-center gap-1.5 rounded-full focus-visible:outline-none"
      >
        <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="text-muted-foreground">{label}:</span>
        <span className="font-medium whitespace-nowrap">
          {value ? fmtDate(value) : 'Semua tanggal'}
        </span>
      </button>
      <input
        ref={inputRef}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`Filter ${label}`}
        tabIndex={-1}
        className="sr-only"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={`Hapus filter ${label}`}
          className="-mr-1 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      )}
    </div>
  )
}

  const TERMINAL = ['BATAL']

  // Selesai/batal = tidak aktif (tanpa badge deadline, tanpa pill tenggat).
  const NONAKTIF = ['SELESAI', 'BATAL']

// Filter "terlambat" ada di tabel counts + rows; tanpa tombol ini tidak pernah terpakai.
const TERLAMBAT_FILTERS = ['terlambat', 'semua', ...ORDER_STATUS] as const

const terlambat = (o: Pick<OrderRow, 'status' | 'jadwal_kirim'>) => {
  if (!o.jadwal_kirim || TERMINAL.includes(o.status ?? '')) return false
  // Bandingkan hari WIB (server & browser wajib sama).
  return hariWIB(o.jadwal_kirim) < hariWIB(new Date())
}

const tanggalPenyembelihan = (o: Pick<OrderRow, 'waktu_penyembelihan'>) =>
  (o.waktu_penyembelihan ?? '').slice(0, 10)

const tanggalKirim = (o: Pick<OrderRow, 'jadwal_kirim'>) =>
  o.jadwal_kirim ? hariWIB(o.jadwal_kirim) : ''

const bayarOrder = (
  o: Pick<OrderRow, 'id_pesanan'>,
  tagihan: Record<string, Tagihan>,
): 'LUNAS' | 'ON_PROGRESS' | 'BELUM_BAYAR' => {
  const tag = tagihan[o.id_pesanan]
  if (tag?.statusBayar === 'LUNAS' || (tag != null && tag.sisaBayar <= 0)) return 'LUNAS'
  return tag?.statusBayar === 'ON_PROGRESS' ? 'ON_PROGRESS' : 'BELUM_BAYAR'
}

export default function DaftarOrders({
  initialOrders,
  editable = false,
  canChangeStatus = false,
  tagihan = {},
  riwayat = {},
  canPay = false,
  canMakeVa = false,
  canPo = false,
  canDelete = false,
  role,
  userId,
  idLokasi,
  namaCloser = {},
  anak = {},
}: {
  initialOrders: OrderRow[]
  editable?: boolean
  canChangeStatus?: boolean
  tagihan?: Record<string, Tagihan>
  riwayat?: Record<string, PembayaranRow[]>
  canPay?: boolean
  canMakeVa?: boolean
  canPo?: boolean
  canDelete?: boolean
  role?: string
  userId?: string
  idLokasi?: string
  namaCloser?: Record<string, string>
  anak?: Record<string, SuratAnak[]>
}) {
  const router = useRouter()
  const [prevInitial, setPrevInitial] = useState(initialOrders)
  const [orders, setOrders] = useState<OrderRow[]>(() =>
    initialOrders.map((o) => ({ ...o, order_lines: o.order_lines ?? [] })),
  )
  // Props baru dari server (router.refresh) harus menggantikan state lama.
  if (prevInitial !== initialOrders) {
    setPrevInitial(initialOrders)
    setOrders(initialOrders.map((o) => ({ ...o, order_lines: o.order_lines ?? [] })))
  }
  const [open, setOpen] = useState<number | null>(null)
  const [suratId, setSuratId] = useState<number | null>(null)
  const [poDialog, setPoDialog] = useState<{ jenis: JenisPoTampil; orderId: number; data: PoData } | null>(null)
  const [poMuat, setPoMuat] = useState<string | null>(null)
  // Menu PO terbuka: posisi fixed dihitung saat klik agar tidak terpotong overflow kartu.
  const [poMenu, setPoMenu] = useState<{ id: number; top: number; left: number } | null>(null)
  const [filter, setFilter] = useState('semua')
  const [cari, setCari] = useState('')
  const [tglPenyembelihan, setTglPenyembelihan] = useState('')
  const [tglKirim, setTglKirim] = useState('')
  const [statusBayar, setStatusBayar] = useState<'semua' | 'lunas' | 'belum'>('semua')
  const [openStatus, setOpenStatus] = useState<number | null>(null)
  const [saving, setSaving] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [disalin, setDisalin] = useState<string | null>(null)
  const [pilih, setPilih] = useState<Set<number>>(new Set())
  const [hapusIds, setHapusIds] = useState<number[]>([])
  const [hapusBusy, setHapusBusy] = useState(false)

  useEffect(() => {
    if (!poMenu) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPoMenu(null)
    }
    const tutup = () => setPoMenu(null)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', tutup, true)
    window.addEventListener('resize', tutup)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', tutup, true)
      window.removeEventListener('resize', tutup)
    }
  }, [poMenu])

  function bisaHapus(o: OrderRow) {
    if (!canDelete || o.status === 'SELESAI' || o.stok_dilepas_at) return false
    if (role === 'seo') return o.closer_id === userId
    if ((role === 'cso' || role === 'branch_manager') && idLokasi) {
      return o.id_lokasi === idLokasi
    }
    return false
  }

  function salin(kunci: string, nilai: string | null | undefined) {
    if (!nilai) return
    void navigator.clipboard?.writeText(nilai)
    setDisalin(kunci)
    window.setTimeout(() => setDisalin((sekarang) => (sekarang === kunci ? null : sekarang)), 1600)
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { total: orders.length, terlambat: 0 }
    for (const s of ORDER_STATUS) c[s] = 0
    for (const o of orders) {
      c[o.status ?? 'BELUM DIPROSES'] = (c[o.status ?? 'BELUM DIPROSES'] ?? 0) + 1
      if (terlambat(o)) c.terlambat += 1
    }
    return c
  }, [orders])

  const rows = useMemo(() => {
    let r =
      filter === 'semua'
        ? [...orders]
        : filter === 'terlambat'
          ? orders.filter(terlambat)
          : orders.filter((o) => (o.status ?? 'BELUM DIPROSES') === filter)
    if (tglPenyembelihan) r = r.filter((o) => tanggalPenyembelihan(o) === tglPenyembelihan)
    if (tglKirim) r = r.filter((o) => tanggalKirim(o) === tglKirim)
    if (statusBayar !== 'semua') {
      const mauLunas = statusBayar === 'lunas'
      r = r.filter((o) => (bayarOrder(o, tagihan) === 'LUNAS') === mauLunas)
    }
    const q = cari.trim().toLowerCase()
    if (q) {
      r = r.filter((o) =>
        [
          o.closing?.nama_customer ?? '',
          o.closing?.no_hp ?? '',
          String(o.id_pesanan),
        ].some((v) => v.toLowerCase().includes(q)),
      )
    }
    r.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
    return r
  }, [orders, filter, cari, tglPenyembelihan, tglKirim, statusBayar, tagihan])

  const adaFilter =
    filter !== 'semua' ||
    cari.trim() !== '' ||
    tglPenyembelihan !== '' ||
    tglKirim !== '' ||
    statusBayar !== 'semua'

  function hapusFilter() {
    setFilter('semua')
    setCari('')
    setTglPenyembelihan('')
    setTglKirim('')
    setStatusBayar('semua')
    setOpen(null)
    setPilih(new Set())
  }

  const bisaDihapusTampil = canDelete ? rows.filter(bisaHapus).map((o) => o.id_pesanan) : []
  const berbayarIds = hapusIds.filter(
    (id) => (tagihan[id]?.statusBayar ?? 'BELUM_BAYAR') !== 'BELUM_BAYAR',
  )
  const semuaDipilih =
    bisaDihapusTampil.length > 0 && bisaDihapusTampil.every((id) => pilih.has(id))

  function togglePilih(id: number) {
    setPilih((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSemua() {
    setPilih((prev) => {
      const next = new Set(prev)
      for (const id of bisaDihapusTampil) {
        if (semuaDipilih) next.delete(id)
        else next.add(id)
      }
      return next
    })
  }

  const surat = suratId ? (orders.find((o) => o.id_pesanan === suratId) ?? null) : null

  async function ubahStatus(id: number, to: string) {
    setSaving(id)
    setError(null)
    try {
      const res = await fetch(`/api/orders/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to_status: to }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        setError(json?.error ?? 'Gagal ubah status')
        return
      }
      // Optimistik: jumlah + chip langsung berubah tanpa tunggu server.
      setOrders((prev) => prev.map((o) => (o.id_pesanan === id ? { ...o, status: to } : o)))
      setOpenStatus(null)
      setOpen(null)
      router.refresh()
    } finally {
      setSaving(null)
    }
  }

  async function hapusTerpilih() {
    if (!hapusIds.length) return
    setHapusBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/orders/hapus-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: hapusIds,
          konfirmasi_bayar: hapusIds.some(
            (id) => (tagihan[id]?.statusBayar ?? 'BELUM_BAYAR') !== 'BELUM_BAYAR',
          ),
        }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        setError(json?.error ?? 'Gagal menghapus pesanan')
        return
      }
      const terhapus = new Set(hapusIds)
      setOrders((prev) => prev.filter((o) => !terhapus.has(o.id_pesanan)))
      setPilih(new Set())
      setHapusIds([])
      setOpen(null)
      router.refresh()
    } finally {
      setHapusBusy(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-brand uppercase">
            Operasional
            <span aria-hidden className="size-1 rounded-full bg-emas" />
            <span className="font-normal tracking-normal text-muted-foreground normal-case">
              Monitoring Real-Time
            </span>
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-4xl font-semibold tracking-[-0.03em] text-maroon">
              Pesanan
            </h1>
            <span className="rounded-full bg-muted px-2.5 py-1 text-sm text-muted-foreground">
              {counts.total} pesanan
            </span>
            {counts.terlambat > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-50 px-2.5 py-1 text-sm font-medium text-red-600">
                <AlertTriangle className="size-3.5" aria-hidden />
                {counts.terlambat} terlambat
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterTanggal
            label="Tanggal Penyembelihan"
            value={tglPenyembelihan}
            onChange={(v) => {
              setTglPenyembelihan(v)
              setOpen(null)
              setPilih(new Set())
            }}
          />
          <FilterTanggal
            label="Tanggal Kirim"
            value={tglKirim}
            onChange={(v) => {
              setTglKirim(v)
              setOpen(null)
              setPilih(new Set())
            }}
          />
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      {pilih.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2">
          <span className="text-sm font-medium text-red-700">{pilih.size} pesanan dipilih</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPilih(new Set())}
              className="inline-flex min-h-11 items-center rounded-lg border border-input bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
            >
              Batalkan pilihan
            </button>
            <button
              type="button"
              onClick={() => setHapusIds([...pilih].sort((a, b) => a - b))}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-red-500 px-3 text-sm font-semibold text-white hover:bg-red-600 focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:outline-none"
            >
              <Trash2 className="size-4" aria-hidden />
              Hapus terpilih
            </button>
          </div>
        </div>
      )}

      <div className="rounded-2xl border bg-card p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {canDelete && bisaDihapusTampil.length > 0 && (
            <button
              type="button"
              onClick={toggleSemua}
              aria-pressed={semuaDipilih}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-input bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
            >
              <span
                aria-hidden
                className={`grid size-4 place-items-center rounded border text-[11px] ${
                  semuaDipilih ? 'border-red-500 bg-red-500 text-white' : 'border-input'
                }`}
              >
                {semuaDipilih ? '✓' : ''}
              </span>
              {semuaDipilih ? 'Batalkan pilihan' : 'Pilih semua yang tampil'}
            </button>
          )}
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            {TERLAMBAT_FILTERS.map((s) => {
              const isLate = s === 'terlambat'
              const n = s === 'semua' ? counts.total : (counts[s] ?? 0)
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setFilter(s)
                    setOpen(null)
                    setPilih(new Set())
                  }}
                  aria-pressed={filter === s}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm tabular-nums focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none ${
                    filter === s
                      ? isLate
                        ? 'border-red-500 bg-red-500 font-semibold text-white'
                        : 'border-brand bg-brand font-semibold text-white'
                      : isLate
                        ? 'border-red-300 text-red-600 hover:bg-red-50'
                        : 'border-input hover:bg-muted'
                  }`}
                >
                  {isLate && <AlertTriangle className="size-3.5" aria-hidden />}
                  {s === 'semua' ? 'Semua' : isLate ? 'Terlambat' : labelStatus(s)}
                  <span className={filter === s ? 'opacity-80' : 'text-muted-foreground'}>{n}</span>
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex min-h-11 items-center gap-2 rounded-full border border-input bg-card px-3 text-sm">
              <span className="text-muted-foreground">Status Bayar:</span>
              <select
                value={statusBayar}
                onChange={(e) => {
                  setStatusBayar(e.target.value as 'semua' | 'lunas' | 'belum')
                  setOpen(null)
                  setPilih(new Set())
                }}
                aria-label="Filter status bayar"
                className="bg-transparent pr-1 text-sm font-medium focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
              >
                <option value="semua">Semua</option>
                <option value="lunas">Lunas</option>
                <option value="belum">Belum Lunas</option>
              </select>
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute inset-y-0 left-3 size-4 text-muted-foreground" aria-hidden />
              <input
                type="search"
                value={cari}
                onChange={(e) => {
                  setCari(e.target.value)
                  setOpen(null)
                  setPilih(new Set())
                }}
                placeholder="Cari nama, no. HP, ID..."
                aria-label="Cari pesanan"
                className="h-11 w-56 rounded-lg border border-input bg-muted/40 pl-9 pr-3 text-sm focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none sm:w-64"
              />
            </div>
          </div>
        </div>
        {rows.length > 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            Menampilkan {rows.length} dari {orders.length} pesanan · terbaru dulu
          </p>
        )}
      </div>

      {rows.length ? (
        <ul className="space-y-3">
          {rows.map((o) => {
            const status = o.status ?? 'BELUM DIPROSES'
            const kunci = sudahH1(o.jadwal_kirim)
            const rilisGagal = Boolean(o.stok_rilis_error) && !o.stok_dilepas_at
            const isOpen = open === o.id_pesanan
            const email = o.closing?.email_customer ?? null
            const wa = waMeLink(o.closing?.no_hp)
            const alamat = o.closing?.alamat ?? ''
            const mapsHref = alamat
              ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(alamat)}`
              : null
            const sumberRaw = o.closing?.sic_mappings
            const sumber =
              (Array.isArray(sumberRaw) ? sumberRaw[0] : sumberRaw)?.sumber_informasi ?? '-'
            const anakList = anak[String(o.closing?.id ?? '')] ?? []
            const opsi = ORDER_STATUS.filter((s) => s !== status)
            const lines = o.order_lines ?? []
            const poItems = jenisPoTersedia(lines, Boolean(o.jadwal_kirim))
            const nAddon = lines.filter((li) => li.kategori !== 'PAKET').length
            const tg = tenggatLabel(o.jadwal_kirim)
            const final = NONAKTIF.includes(status)
            const tag = tagihan[o.id_pesanan]
            const bayar = bayarOrder(o, tagihan)
            const lunas = bayar === 'LUNAS'
            const sisa = tag ? tag.sisaBayar : Number(o.harga_final) || 0
            const terbayar = tag?.totalTerbayar ?? 0
            const subPaket = lines
              .filter((li) => li.kategori === 'PAKET')
              .reduce((s, li) => s + Number(li.qty) * Number(li.harga_satuan), 0)
            const subAddon = lines
              .filter((li) => li.kategori !== 'PAKET')
              .reduce((s, li) => s + Number(li.qty) * Number(li.harga_satuan), 0)
            const diskon = Number(o.diskon) || 0
            const keluarMap = new Map<string, { sku: string; nama: string; qty: number }>()
            for (const it of o.order_items ?? []) {
              const cur = keluarMap.get(it.sku) ?? { sku: it.sku, nama: it.nama_barang ?? it.sku, qty: 0 }
              cur.qty += Number(it.qty) || 0
              keluarMap.set(it.sku, cur)
            }
            const keluar = [...keluarMap.values()]
            const statusOpen = openStatus === o.id_pesanan
            const totalTagihan = tag?.hargaFinal ?? (Number(o.harga_final) || 0)
            const cicilan =
              tag?.statusBayar === 'ON_PROGRESS' ||
              (terbayar > 0 && sisa > 0) ||
              o.tipe_pembayaran === 'CICILAN'
  async function bukaPo(jenis: JenisPoTampil, id: number) {
    const kunci = `${jenis}:${id}`
    setPoMuat(kunci)
    setError(null)
    try {
      const res = await fetch(`/api/orders/${id}/po-${jenis}`)
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(json?.error ?? `Gagal memuat PO ${jenis}`)
        return
      }
      // PO Lainnya butuh seluruh daftar add-on + status pilihan, bukan hanya item tersimpan.
      const data = (jenis === 'lainnya' ? json.preview : (json.po ?? json.preview)) as PoData
      setPoDialog({ jenis, orderId: id, data })
    } finally {
      setPoMuat((k) => (k === kunci ? null : k))
    }
  }

  return (
              <li key={o.id_pesanan}>
                <Card className="relative overflow-hidden rounded-2xl py-0 shadow-sm">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                      <div className="min-w-0 flex-1 basis-64">
                        <div className="flex flex-wrap items-center gap-2">
                          {canDelete && (
                            <input
                              type="checkbox"
                              checked={pilih.has(o.id_pesanan)}
                              disabled={!bisaHapus(o)}
                              onChange={() => togglePilih(o.id_pesanan)}
                              aria-label={`Pilih pesanan ${o.id_pesanan} untuk dihapus`}
                              title={
                                bisaHapus(o)
                                  ? 'Pilih pesanan ini'
                                  : 'Pesanan selesai atau yang stoknya sudah keluar tidak bisa dihapus'
                              }
                              className="size-5 shrink-0 cursor-pointer accent-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                            />
                          )}
                          <span className="text-lg font-semibold break-all text-foreground">
                            {o.closing?.nama_customer ?? '-'}
                          </span>
                          <span className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${PILL_ORDER[status] ?? ''}`}>
                            {labelStatus(status)}
                          </span>
                          <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold ${PILL_BAYAR[bayar]}`}>
                            {lunas && <Check className="size-3" aria-hidden />}
                            {LABEL_BAYAR[bayar]}
                          </span>
                          {!final && (
                            <span className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${PILL_TENGGAT[tg.tone]}`}>
                              {tg.text}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                          ID Pesanan: {o.id_pesanan}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[11px] tracking-wide text-muted-foreground uppercase">
                          Total tagihan
                        </p>
                        <p className="text-2xl font-semibold text-maroon tabular-nums">
                          {fmtRp(totalTagihan)}
                        </p>
                        <p className={`mt-0.5 text-xs font-medium tabular-nums ${lunas ? 'text-emerald-700' : 'text-red-600'}`}>
                          {lunas
                            ? 'Lunas'
                            : terbayar > 0
                              ? `Sisa ${fmtRp(sisa)}`
                              : 'Belum ada pembayaran'}
                        </p>
                      </div>
                    </div>

                    <dl className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-muted/40 p-3 sm:grid-cols-4">
                      <div className="min-w-0">
                        <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">No. HP</dt>
                        <dd className="flex items-center gap-1 text-sm tabular-nums">
                          <span className="truncate">{o.closing?.no_hp ?? '-'}</span>
                          <button
                            type="button"
                            onClick={() => navigator.clipboard?.writeText(o.closing?.no_hp ?? '')}
                            aria-label={`Salin no. HP ${o.closing?.nama_customer ?? ''}`}
                            className="grid size-11 shrink-0 place-items-center rounded hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                          >
                            <Copy className="size-3.5 text-muted-foreground" aria-hidden />
                          </button>
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">Penyembelihan</dt>
                        <dd className="flex items-center gap-1.5 text-sm tabular-nums">
                          <Clock3 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                          {o.waktu_penyembelihan ? fmtDate(o.waktu_penyembelihan) : '-'}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">Kirim</dt>
                        <dd className="flex items-center gap-1.5 text-sm tabular-nums">
                          <CalendarDays className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                          {fmtDate(o.jadwal_kirim)}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">Skema bayar</dt>
                        <dd className="text-sm">
                          <span className={`inline-flex rounded border px-2 py-0.5 text-xs font-semibold ${
                            cicilan
                              ? 'border-emas/70 bg-emas/15 text-maroon'
                              : lunas
                                ? 'border-hijau/70 bg-hijau/15 text-emerald-800'
                                : 'border-input bg-background text-muted-foreground'
                          }`}>
                            {cicilan ? 'Cicilan' : lunas ? 'Lunas' : (o.tipe_pembayaran ?? 'Penuh')}
                          </span>
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed pt-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(null)
                            setSuratId(o.id_pesanan)
                          }}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-input px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                        >
                          <FileText className="size-4 text-muted-foreground" aria-hidden />
                          Detail Order
                        </button>
                        {canPo && poItems.length > 0 && (
                          <button
                            type="button"
                            aria-haspopup="menu"
                            aria-expanded={poMenu?.id === o.id_pesanan}
                            onClick={(e) => {
                              if (poMenu?.id === o.id_pesanan) {
                                setPoMenu(null)
                                return
                              }
                              const r = e.currentTarget.getBoundingClientRect()
                              // Buka ke atas bila ruang bawah tidak cukup (menu fixed, tidak ikut scroll).
                              const tinggiMenu = 150
                              const top =
                                window.innerHeight - r.bottom >= tinggiMenu
                                  ? r.bottom + 4
                                  : Math.max(8, r.top - tinggiMenu)
                              setPoMenu({ id: o.id_pesanan, top, left: r.left })
                            }}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-input px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                          >
                            <Printer className="size-4 text-muted-foreground" aria-hidden />
                            Cetak &amp; PO
                            <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
                          </button>
                        )}
                        {canPo && poMenu && poMenu.id === o.id_pesanan &&
                          createPortal(
                            <>
                              <div className="fixed inset-0 z-40" aria-hidden onClick={() => setPoMenu(null)} />
                              <div
                                role="menu"
                                aria-label="Cetak & PO"
                                style={{ top: poMenu.top, left: poMenu.left }}
                                className="fixed z-50 max-h-[70vh] w-56 overflow-y-auto rounded-lg border bg-card p-1 shadow-lg"
                              >
                                {PO_MENU.filter((m) => poItems.includes(m.jenis)).map(({ jenis, label, Icon }) => {
                                  const loading = poMuat === `${jenis}:${o.id_pesanan}`
                                  return (
                                    <button
                                      key={jenis}
                                      type="button"
                                      role="menuitem"
                                      disabled={loading}
                                      onClick={() => {
                                        setPoMenu(null)
                                        void bukaPo(jenis, o.id_pesanan)
                                      }}
                                      className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50"
                                    >
                                      <Icon className="size-4 text-muted-foreground" aria-hidden />
                                      {loading ? 'Memuat…' : label}
                                    </button>
                                  )
                                })}
                              </div>
                            </>,
                            document.body,
                          )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(o.id_pesanan)
                            setOpenStatus(null)
                          }}
                          aria-expanded={isOpen}
                          aria-haspopup="dialog"
                          aria-label={`Buka rincian ${o.closing?.nama_customer ?? ''}`}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-emas/60 px-3 text-sm font-medium text-maroon hover:bg-emas/10 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                        >
                          Rincian ({lines.length})
                          {isOpen ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
                        </button>
                        {canChangeStatus && status !== 'BATAL' && opsi.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setOpenStatus(statusOpen ? null : o.id_pesanan)}
                            aria-expanded={statusOpen}
                            aria-label={`Ubah status pesanan ${o.closing?.nama_customer ?? ''}`}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-emas px-3 text-sm font-semibold text-maroon hover:bg-emas-hover focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                          >
                            Ubah status
                            {statusOpen ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
                          </button>
                        )}
                      </div>
                    </div>
                    {statusOpen && opsi.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2 rounded-lg border bg-muted/40 p-2">
                        {opsi.map((s) => (
                          <button
                            key={s}
                            type="button"
                            disabled={saving === o.id_pesanan}
                            onClick={() => void ubahStatus(o.id_pesanan, s)}
                            className="inline-flex min-h-11 items-center rounded-lg border border-input bg-background px-3 text-sm font-medium hover:bg-emas/10 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50"
                          >
                            {saving === o.id_pesanan ? 'Menyimpan…' : s}
                          </button>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
                <Sheet
                  open={isOpen}
                  onOpenChange={(next) => {
                    if (!next) {
                      setOpen(null)
                      setOpenStatus(null)
                    }
                  }}
                >
                  <SheetContent
                    side="right"
                    showCloseButton={false}
                    className="w-full gap-0 p-0 sm:w-1/2 sm:max-w-[720px]"
                  >
                    <div className="flex h-full min-h-0 flex-col">
                      <SheetHeader className="shrink-0 gap-0 border-b bg-background p-4 sm:px-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-muted-foreground tabular-nums">
                              Order #{o.id_pesanan} · {fmtDate(o.tanggal_transaksi)}
                            </p>
                            <SheetTitle className="mt-1 text-2xl font-semibold tracking-[-0.02em] break-words text-maroon">
                              {o.closing?.nama_customer ?? 'Tanpa nama'}
                              <span className="ml-1 align-middle text-xs font-normal text-muted-foreground">
                                (Pemesan Utama)
                              </span>
                            </SheetTitle>
                            <SheetDescription className="mt-1 text-sm text-muted-foreground">
                              {o.closing?.jenis_customer
                                ? `Customer ${o.closing.jenis_customer}`
                                : 'Data customer dari closing'}
                            </SheetDescription>
                          </div>
                          <SheetClose render={<Button variant="ghost" className="size-11" aria-label="Tutup panel" />}>
                            <X className="size-5" aria-hidden />
                          </SheetClose>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <span className={`inline-block rounded-md border px-2 py-0.5 text-xs font-semibold ${PILL_ORDER[status] ?? ''}`}>
                            {status}
                          </span>
                          <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${PILL_BAYAR[bayar]}`}>
                            {lunas && <Check className="size-3" aria-hidden />}
                            {LABEL_BAYAR[bayar]}
                          </span>
                          {!final && (
                            <span className={`inline-block rounded-md border px-2 py-0.5 text-xs font-semibold ${PILL_TENGGAT[tg.tone]}`}>
                              {tg.text}
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            className="min-h-11 gap-1.5"
                            onClick={() => {
                              setOpen(null)
                              setSuratId(o.id_pesanan)
                            }}
                            aria-label={`Cetak surat order ${o.closing?.nama_customer ?? ''}`}
                          >
                            <Printer className="size-4" aria-hidden />
                            Cetak Surat
                          </Button>
                          {canPo && (
                            <>
                              {([
                                ['hewan', 'PO Hewan', Truck],
                                ['masak', 'PO Masak', ChefHat],
                                ['lainnya', 'PO Lainnya', Package],
                              ] as const).map(([jenis, label, Icon]) => {
                                const loading = poMuat === `${jenis}:${o.id_pesanan}`
                                return (
                                  <Button
                                    key={jenis}
                                    type="button"
                                    variant="outline"
                                    className="min-h-11 gap-1.5"
                                    onClick={() => {
                                      setOpen(null)
                                      void bukaPo(jenis, o.id_pesanan)
                                    }}
                                    disabled={loading}
                                    aria-label={`Buka ${label} order ${o.closing?.nama_customer ?? ''}`}
                                  >
                                    <Icon className="size-4" aria-hidden />
                                    {loading ? 'Memuat…' : label}
                                  </Button>
                                )
                              })}
                            </>
                          )}
                        </div>
                      </SheetHeader>

                      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
                        <div className="space-y-3">
                          {rilisGagal && (
                            <div
                              role="alert"
                              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
                            >
                              <p className="font-medium">Rilis stok gagal</p>
                              <p className="mt-0.5 break-words">{o.stok_rilis_error}</p>
                              <p className="mt-1 text-xs">
                                Lakukan restock (barang masuk/transfer) atau batalkan order lalu buat order baru.
                                Paket tidak bisa diubah mulai H-1.
                              </p>
                            </div>
                          )}
                          <section className="rounded-xl border bg-card p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="text-sm font-semibold text-maroon">Profil pesanan &amp; kontak</h3>
                                <p className="mt-0.5 text-xs text-maroon/70">Data pemesan dari closing.</p>
                              </div>
                              {editable && status !== 'BATAL' && (
                                <Link
                                  href={`/orders/${o.id_pesanan}/ubah`}
                                  aria-label={`Ubah data pesanan ${o.closing?.nama_customer ?? ''}`}
                                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-input px-3 text-xs font-semibold text-maroon hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                                >
                                  <Pencil className="size-3.5" aria-hidden />
                                  Edit
                                </Link>
                              )}
                            </div>

                            <div className="mt-3 grid gap-3 lg:grid-cols-2">
                              <div className="min-w-0 rounded-lg border bg-muted/20 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-maroon/70">
                                    <Phone className="size-4 shrink-0" aria-hidden />
                                    No. WhatsApp
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => salin('wa', o.closing?.no_hp)}
                                    aria-label={`Salin no. WhatsApp ${o.closing?.nama_customer ?? ''}`}
                                    className="inline-flex min-h-11 items-center gap-1 rounded px-2 text-xs font-semibold text-maroon hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                                  >
                                    <Copy className="size-3.5" aria-hidden />
                                    {disalin === 'wa' ? 'Tersalin' : 'Salin'}
                                  </button>
                                </div>
                                <p className="mt-2 break-all text-sm font-semibold tabular-nums text-maroon">
                                  {o.closing?.no_hp ?? '-'}
                                </p>
                                {wa && (
                                  <a
                                    href={wa}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                                  >
                                    WhatsApp
                                  </a>
                                )}
                              </div>

                              <div className="min-w-0 rounded-lg border bg-muted/20 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-maroon/70">
                                    <Mail className="size-4 shrink-0" aria-hidden />
                                    Email
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => salin('email', email)}
                                    aria-label={`Salin email ${o.closing?.nama_customer ?? ''}`}
                                    className="inline-flex min-h-11 items-center gap-1 rounded px-2 text-xs font-semibold text-maroon hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                                  >
                                    <Copy className="size-3.5" aria-hidden />
                                    {disalin === 'email' ? 'Tersalin' : 'Salin'}
                                  </button>
                                </div>
                                <div className="mt-2 flex min-w-0 items-start justify-between gap-2">
                                  <p className="min-w-0 break-all text-sm font-semibold text-maroon">{email ?? '-'}</p>
                                  {email && (
                                    <a
                                      href={`mailto:${email}`}
                                      aria-label={`Kirim email ke ${email}`}
                                      className="grid size-11 shrink-0 place-items-center rounded hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                                    >
                                      <ExternalLink className="size-4 text-maroon" aria-hidden />
                                    </a>
                                  )}
                                </div>
                              </div>

                              <div className="min-w-0 rounded-lg border bg-muted/20 p-3 sm:col-span-2 lg:col-span-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-maroon/70">
                                    <MapPin className="size-4 shrink-0" aria-hidden />
                                    Alamat Pengiriman / Pelanggan
                                  </span>
                                  {mapsHref && (
                                    <a
                                      href={mapsHref}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-input px-3 text-xs font-semibold text-maroon hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                                    >
                                      <MapPin className="size-3.5" aria-hidden />
                                      Maps
                                    </a>
                                  )}
                                </div>
                                <p className="mt-2 break-words text-sm font-semibold text-maroon">{alamat || '-'}</p>
                              </div>
                            </div>

                            <div className="mt-3 grid gap-2 sm:grid-cols-3">
                              <div className="min-w-0 rounded-lg border p-3">
                                <p className="text-[11px] font-medium text-maroon/70">Jenis customer</p>
                                <span className="mt-1 inline-flex rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">
                                  {o.closing?.jenis_customer ?? '-'}
                                </span>
                              </div>
                              <div className="min-w-0 rounded-lg border p-3">
                                <p className="text-[11px] font-medium text-maroon/70">Sumber informasi</p>
                                <span className="mt-1 inline-flex rounded border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-800">
                                  {sumber}
                                </span>
                              </div>
                              <div className="min-w-0 rounded-lg border p-3">
                                <p className="text-[11px] font-medium text-maroon/70">Tanggal masuk</p>
                                <span className="mt-1 inline-flex rounded border border-input bg-muted/40 px-2 py-1 text-xs font-semibold tabular-nums text-maroon">
                                  {fmtDate(o.tanggal_transaksi)}
                                </span>
                              </div>
                            </div>
                          </section>

                          <section className="rounded-xl border bg-card p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <SectionHeading>Data anak</SectionHeading>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                  Dipakai untuk sertifikat dan risalah.
                                </p>
                              </div>
                              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                                {anakList.length} anak
                              </span>
                            </div>
                            {anakList.length ? (
                              <ul className="mt-3 space-y-2">
                                {anakList.map((a, i) => (
                                  <li key={`${a.nama_anak}-${i}`} className="rounded-lg border bg-muted/20 p-3">
                                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                                      <p className="text-sm font-semibold break-words">{a.nama_anak}</p>
                                      <p className="text-xs text-muted-foreground">
                                        {a.jenis_kelamin} · {fmtDate(a.tanggal_lahir)}
                                      </p>
                                    </div>
                                    <dl className="mt-2 grid gap-1 text-sm lg:grid-cols-2">
                                      <div className="min-w-0">
                                        <dt className="text-xs text-muted-foreground">Tempat lahir</dt>
                                        <dd className="break-words">{a.tempat_lahir || '-'}</dd>
                                      </div>
                                      <div className="min-w-0">
                                        <dt className="text-xs text-muted-foreground">Nama ayah</dt>
                                        <dd className="break-words">{a.nama_ayah || '-'}</dd>
                                      </div>
                                      <div className="min-w-0">
                                        <dt className="text-xs text-muted-foreground">Nama ibu</dt>
                                        <dd className="break-words">{a.nama_ibu || '-'}</dd>
                                      </div>
                                      {a.keterangan && (
                                        <div className="min-w-0 sm:col-span-2">
                                          <dt className="text-xs text-muted-foreground">Keterangan</dt>
                                          <dd className="break-words">{a.keterangan}</dd>
                                        </div>
                                      )}
                                    </dl>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="mt-3 text-sm text-muted-foreground">Belum ada data anak.</p>
                            )}
                          </section>

                          <section className="rounded-xl border bg-card p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <SectionHeading>Rincian paket &amp; menu olahan</SectionHeading>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                  {lines.length} baris · {nAddon} add-on
                                </p>
                              </div>
                              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                                {lines.length} item
                              </span>
                            </div>
                            {lines.length ? (
                              <ul className="mt-3 space-y-2">
                                {lines.map((li) => (
                                  <li key={li.id_baris} className="rounded-lg border bg-muted/20 p-3">
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="min-w-0">
                                        <p className="text-sm font-semibold break-words">{li.nama_item}</p>
                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                          {li.kategori === 'PAKET' ? 'Paket' : 'Add-on'} · {fmtNum(li.qty)}{' '}
                                          {satuanQty(li.nama_item)} {fmtRp(li.harga_satuan)}
                                        </p>
                                        {fmtPaket(li) && (
                                          <p className="mt-1 text-xs text-muted-foreground">
                                            {fmtPaket(li)}
                                            {ekorBaris(li) > 0 ? ` · ${ekorBaris(li)} ekor` : ''}
                                          </p>
                                        )}
                                        {(li.order_olahan ?? []).length > 0 && (
                                          <p className="mt-1 text-xs text-muted-foreground">
                                            Olahan:{' '}
                                            {(li.order_olahan ?? [])
                                              .map(
                                                (ol) =>
                                                  `${ol.nama_olahan} (${OLAHAN_LABEL[ol.kategori] ?? ol.kategori})`,
                                              )
                                              .join(' · ')}
                                          </p>
                                        )}
                                      </div>
                                      <p className="shrink-0 text-sm font-semibold tabular-nums">
                                        {fmtRp(Number(li.qty) * Number(li.harga_satuan))}
                                      </p>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="mt-3 text-sm text-muted-foreground">Tanpa rincian paket.</p>
                            )}
                            <dl className="mt-3 space-y-1.5 border-t pt-3 text-sm tabular-nums">
                              <div className="flex justify-between gap-2">
                                <dt className="text-muted-foreground">Subtotal paket</dt>
                                <dd>{fmtRp(subPaket)}</dd>
                              </div>
                              {subAddon > 0 && (
                                <div className="flex justify-between gap-2">
                                  <dt className="text-muted-foreground">Add-on</dt>
                                  <dd>{fmtRp(subAddon)}</dd>
                                </div>
                              )}
                              {diskon > 0 && (
                                <div className="flex justify-between gap-2">
                                  <dt className="text-muted-foreground">Diskon</dt>
                                  <dd>−{fmtRp(diskon)}</dd>
                                </div>
                              )}
                              {terbayar > 0 && (
                                <div className="flex justify-between gap-2 text-emerald-700">
                                  <dt>Terbayar</dt>
                                  <dd>{fmtRp(terbayar)}</dd>
                                </div>
                              )}
                              <div className="flex justify-between gap-2 border-t pt-2 text-base font-semibold text-brand">
                                <dt>Total</dt>
                                <dd>{fmtRp(o.harga_final)}</dd>
                              </div>
                              {!lunas && (
                                <div className="flex justify-between gap-2 border-t pt-2 font-semibold text-red-600">
                                  <dt>Sisa bayar</dt>
                                  <dd>{fmtRp(sisa)}</dd>
                                </div>
                              )}
                            </dl>
                          </section>

                          <section className="rounded-xl border bg-card p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <SectionHeading>Barang keluar</SectionHeading>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                  Inventory yang dipakai untuk pesanan ini.
                                </p>
                              </div>
                              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                                {keluar.length} SKU
                              </span>
                            </div>
                            {keluar.length ? (
                              <ul className="mt-3 space-y-2">
                                {keluar.map((it) => (
                                  <li
                                    key={it.sku}
                                    className="flex items-center justify-between gap-3 rounded-lg border bg-muted/20 px-3 py-2"
                                  >
                                    <div className="min-w-0">
                                      <p className="truncate text-sm font-medium">{it.nama}</p>
                                      <p className="font-mono text-[11px] text-muted-foreground">{it.sku}</p>
                                    </div>
                                    <span className="shrink-0 rounded-md bg-brand/10 px-2 py-1 text-xs font-semibold text-brand tabular-nums">
                                      {fmtNum(it.qty)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="mt-3 text-sm text-muted-foreground">
                                Belum ada barang keluar. Stok fisik dirilis saat pembayaran lunas dan H-1.
                              </p>
                            )}
                          </section>

                          <section className="rounded-xl border bg-card p-4">
                            <SectionHeading>Penerimaan pembayaran</SectionHeading>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              VA otomatis atau catat transfer manual.
                            </p>
                            <PanelBayar
                              key={`${o.id_pesanan}:${o.metode_pembayaran ?? ''}`}
                              orderId={o.id_pesanan}
                              tagihan={tagihan[o.id_pesanan]}
                              riwayat={riwayat[o.id_pesanan]}
                              namaCustomer={o.closing?.nama_customer ?? null}
                              noHp={o.closing?.no_hp ?? null}
                              jatuhTempo={tg.text}
                              canPay={canPay}
                              canMakeVa={canMakeVa}
                              metodePembayaran={o.metode_pembayaran ?? null}
                              onChanged={() => router.refresh()}
                            />
                          </section>
                        </div>
                      </div>

                      <SheetFooter className="shrink-0 gap-0 border-t bg-background p-4 sm:px-5">
                        {error && (
                          <p role="alert" className="mb-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                            {error}
                          </p>
                        )}
                        {kunci && status !== 'BATAL' && (
                          <p className="mb-2 text-xs text-muted-foreground">
                            Paket dan komposisi terkunci sejak H-1. Pembayaran & jadwal bisa diubah sebelum stok dilepas; data customer dan anak masih bisa diubah.
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <SheetClose render={<Button type="button" variant="outline" className="min-h-11 flex-1" />}>
                            Tutup Panel
                          </SheetClose>
                          {editable && status !== 'BATAL' && (
                            <Link
                              href={`/orders/${o.id_pesanan}/ubah`}
                              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-input bg-background px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                            >
                              {kunci ? 'Lihat Pesanan' : 'Ubah Pesanan'}
                            </Link>
                          )}
                          {canChangeStatus && status !== 'BATAL' && opsi.length > 0 && (
                            <Button
                              type="button"
                              className="min-h-11 flex-1 gap-1.5 bg-emas text-maroon hover:bg-emas-hover"
                              onClick={() => setOpenStatus(statusOpen ? null : o.id_pesanan)}
                              aria-expanded={statusOpen}
                              aria-label={`Ubah status pesanan ${o.closing?.nama_customer ?? ''}`}
                            >
                              Ubah Status
                              {statusOpen ? (
                                <ChevronUp className="size-4" aria-hidden />
                              ) : (
                                <ChevronDown className="size-4" aria-hidden />
                              )}
                            </Button>
                          )}
                        </div>
                        {statusOpen && opsi.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2 rounded-lg border bg-muted/40 p-2">
                            {opsi.map((s) => (
                              <button
                                key={s}
                                type="button"
                                disabled={saving === o.id_pesanan}
                                onClick={() => ubahStatus(o.id_pesanan, s)}
                                className="inline-flex min-h-11 items-center rounded-lg border border-input bg-background px-3 text-sm font-medium hover:bg-emas/10 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50"
                              >
                            {saving === o.id_pesanan ? 'Menyimpan…' : labelStatus(s)}
                              </button>
                            ))}
                          </div>
                        )}
                      </SheetFooter>
                    </div>
                  </SheetContent>
                </Sheet>
              </li>
            )
          })}
        </ul>
      ) : (
        <Card>
          <CardContent className="px-4 py-10 text-center">
            {adaFilter ? (
              <>
                <p className="text-lg font-medium">Tidak ada pesanan yang cocok dengan filter</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Ubah atau hapus filter untuk melihat pesanan lain.
                </p>
                <button
                  type="button"
                  onClick={hapusFilter}
                  className="mt-3 inline-flex min-h-11 items-center rounded-full border border-input bg-background px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                >
                  Hapus semua filter
                </button>
              </>
            ) : (
              <>
                <p className="text-lg font-medium">Belum ada pesanan</p>
                <p className="mt-1 text-sm text-muted-foreground">Pesanan dibuat dari menu Closing.</p>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {surat && (
        <SuratOrder
          order={surat}
          tagihan={tagihan[surat.id_pesanan]}
          anak={anak[surat.closing?.id ?? ''] ?? []}
          closerNama={surat.closer_nama ?? namaCloser[surat.closer_id] ?? null}
          onClose={() => setSuratId(null)}
        />
      )}

      {poDialog && (
        <PoDokumen
          key={`${poDialog.jenis}:${poDialog.orderId}`}
          orderId={poDialog.orderId}
          jenis={poDialog.jenis}
          data={poDialog.data}
          onClose={() => setPoDialog(null)}
          onSaved={() => router.refresh()}
        />
      )}

      <KonfirmasiHapusOrders
        ids={hapusIds}
        berbayarIds={berbayarIds}
        busy={hapusBusy}
        onClose={() => setHapusIds([])}
        onHapus={() => void hapusTerpilih()}
      />
    </div>
  )
}
