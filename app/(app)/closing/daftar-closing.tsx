'use client'
import { Fragment, useMemo, useState } from 'react'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { tenggatLabel, statusClosing, ekorOrder, STATUS_LABEL, statusPembayaranClosing, type StatusClosing, type StatusBayarClosing } from '@/lib/closing'
import { fmtDate, fmtRp } from '@/lib/utils/format'
import type { PembayaranRow, Tagihan } from '@/lib/payments/types'
import { ChevronDown, ChevronUp, Clock, Plus, Search, UserPlus, Users } from 'lucide-react'

export type OrderOlahan = { nama_olahan: string; kategori: string }

export type statSEO = {
  id: string,
  email: string,
  nClosing: number,
  ekor: number,
  pendapatan: number
}

export type OrderLine = {
  id_baris: string
  nama_item: string
  kategori: string
  qty: number
  harga_satuan: number
  order_olahan?: OrderOlahan[]
  paket?: { tipe: string | null; anak: string | null; porsi: number | null; jenis: string | null; jumlah_hewan: number | null } | null
}

export type Order = {
  id_pesanan: string
  status: string | null
  tipe_pembayaran: string | null
  metode_pembayaran: string | null
  harga_final: number | null
  qty: number | null
  jadwal_kirim: string | null
  waktu_tiba: string | null
  tanggal_transaksi: string | null
  created_at: string
  closer_nama?: string | null
  order_lines: OrderLine[]
}

export type Closing = {
  id: number
  nama_customer: string
  no_hp: string
  email_customer?: string | null
  email?: string | null
  alamat: string
  jenis_customer: string | null
  id_sumber_informasi: string | null
  sumber_kemitraan: string | null
  sic_mappings?: { sumber_informasi: string; kategori_sic: string } | null
  kemitraan?: { nama: string; kode: string } | null
  status: StatusClosing
  created_by: string
  created_at: string
  orders?: Order[]
}

const PILL: Record<Closing['status'], string> = {
  'BELUM DIPROSES': 'border-pink-300 bg-pink-50 text-pink-700',
  DIPROSES: 'border-blue-300 bg-blue-50 text-blue-700',
  SELESAI: 'border-maroon bg-maroon text-white',
  BATAL: 'border-red-800 bg-red-800 text-white',
}

const PILL_BAYAR: Record<StatusBayarClosing, string> = {
  LUNAS: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  'BELUM LUNAS': 'border-pink-300 bg-pink-50 text-pink-700',
  BATAL: 'border-red-300 bg-red-50 text-red-700',
}

const TENGGAT_TEKS: Record<string, string> = {
  now: 'text-maroon',
  late: 'text-red-600',
  soon: 'text-amber-600',
  none: 'text-muted-foreground',
}

// Nilai closing aktif: order BATAL tidak dihitung (tidak menagih, tidak berpiutang).
const closingTotal = (l: Closing) =>
  (l.orders ?? [])
    .filter((o) => o.status !== 'BATAL')
    .reduce((s, o) => s + (Number(o.harga_final) || 0), 0)

const closingEmail = (l: Closing) => l.email_customer ?? l.email ?? null
const closingCloser = (l: Closing, names: Record<string, string>) =>
  l.orders?.find((o) => o.closer_nama)?.closer_nama ?? names[l.created_by] ?? l.created_by.slice(0, 8)

const initials = (nama: string) =>
  nama
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((kata) => kata[0] ?? '')
    .join('')
    .toUpperCase() || '—'

// Tenggat terburuk per closing (late > now > soon) supaya tenggat overdue
// terlihat tanpa harus membuka baris.
const worstTenggat = (orders: Order[]) =>
  orders.reduce<{ tone: string; text: string } | null>((acc, o) => {
    const t = tenggatLabel(o.jadwal_kirim)
    if (t.tone === 'none') return acc
    const rank = { late: 3, now: 2, soon: 1 } as Record<string, number>
    if (!acc || (rank[t.tone] ?? 0) > (rank[acc.tone] ?? 0)) return { tone: t.tone, text: t.text }
    return acc
  }, null)

export default function DaftarClosing({
  initialClosing,
  namaSEO = {},
  namaUser = 'Pengguna',
  namaLokasi = 'BDG-RAYA',
  tagihan = {},
  riwayat = {},
}: {
  initialClosing: Closing[]
  namaSEO?: Record<string, string>
  namaUser?: string
  role?: string
  namaLokasi?: string
  tagihan?: Record<string, Tagihan>
  riwayat?: Record<string, PembayaranRow[]>
}) {
  const [prevInitial, setPrevInitial] = useState(initialClosing)
  const [closing, setClosing] = useState<Closing[]>(() =>
    initialClosing.map((l) => ({ ...l, orders: l.orders ?? [] })),
  )
  // Props baru dari server (router.refresh) harus menggantikan state lama.
  // setClosing dipakai pola render-adjust di bawah agar tak basi.
  if (prevInitial !== initialClosing) {
    setPrevInitial(initialClosing)
    setClosing(initialClosing.map((l) => ({ ...l, orders: l.orders ?? [] })))
  }
  const [open, setOpen] = useState<number | null>(null)
  const [filter, setFilter] = useState('semua')
  const [sort, setSort] = useState<'baru' | 'lama'>('baru')
  const [query, setQuery] = useState('')

  // Daftar default: BATAL dikecualikan (tetap dibuka via filter Status = Batal).
  const aktif = useMemo(
    () => closing.filter((l) => statusClosing(l.orders) !== 'BATAL'),
    [closing],
  )

  const counts = useMemo(() => {
    const c = { total: aktif.length, 'BELUM DIPROSES': 0, DIPROSES: 0, SELESAI: 0, BATAL: 0 }
    for (const l of aktif) c[statusClosing(l.orders)] += 1
    c.BATAL = closing.length - aktif.length
    return c
  }, [closing, aktif])

  // Ringkasan uang seluruh closing aktif: berapa yang sudah masuk vs masih piutang.
  const kas = useMemo(() => {
    let nilai = 0
    let terbayar = 0
    let piutang = 0
    let ekor = 0
    let lunas = 0
    let nOrder = 0
    for (const l of aktif) {
      for (const o of l.orders ?? []) {
        if (o.status === 'BATAL') continue
        const harga = Number(o.harga_final) || 0
        const tg = tagihan[o.id_pesanan]
        const bayar = Math.min(harga, Math.max(0, Number(tg?.totalTerbayar) || 0))
        const sisa = tg ? Math.max(0, Number(tg.sisaBayar) || 0) : Math.max(0, harga - bayar)
        nilai += harga
        terbayar += bayar
        piutang += sisa
        if (tg?.statusBayar === 'LUNAS') lunas += 1
        nOrder += 1
        ekor += ekorOrder(o.order_lines)
      }
    }
    return { nilai, terbayar, piutang, ekor, lunas, nOrder }
  }, [aktif, tagihan])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    let r =
      filter === 'semua'
        ? [...aktif]
        : filter === 'BATAL'
          ? closing.filter((l) => statusClosing(l.orders) === 'BATAL')
          : aktif.filter((l) => statusClosing(l.orders) === filter)
    if (q) {
      r = r.filter((l) =>
        [l.id, l.nama_customer, l.no_hp, l.email_customer ?? '', l.jenis_customer ?? '', l.sic_mappings?.sumber_informasi ?? '', l.kemitraan?.nama ?? '', closingCloser(l, namaSEO)]
          .join(' ')
          .toLowerCase()
          .includes(q),
      )
    }
    r.sort((a, b) =>
      sort === 'baru'
        ? +new Date(b.created_at) - +new Date(a.created_at)
        : +new Date(a.created_at) - +new Date(b.created_at),
    )
    return r
  }, [aktif, closing, filter, sort, query, namaSEO])

  const tabs = [
    { key: 'semua', label: 'Semua', n: counts.total },
    { key: 'BELUM DIPROSES', label: STATUS_LABEL['BELUM DIPROSES'], n: counts['BELUM DIPROSES'] },
    { key: 'DIPROSES', label: 'Diproses', n: counts.DIPROSES },
    { key: 'SELESAI', label: 'Selesai', n: counts.SELESAI },
    { key: 'BATAL', label: 'Batal', n: counts.BATAL },
  ]

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-muted-foreground uppercase">
            CRM · {namaLokasi}
          </p>
          <h1 className="mt-1 font-heading text-3xl font-semibold tracking-[-0.03em] text-maroon sm:text-4xl">
            Selamat Datang, {namaUser}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Lead yang sudah closing, siap diteruskan ke CSO dan diproses menjadi order.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-maroon/10 bg-white px-3 py-1 font-medium text-maroon tabular-nums">
            <Users className="size-3.5 text-brand" aria-hidden />
            {counts.total} closing
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/15 bg-brand/5 px-3 py-1 font-medium text-brand tabular-nums">
            <UserPlus className="size-3.5" aria-hidden />
            {counts['BELUM DIPROSES']} belum diproses
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emas/30 bg-emas/10 px-3 py-1 font-medium text-maroon tabular-nums">
            <Clock className="size-3.5" aria-hidden />
            {counts.DIPROSES} diproses
          </span>
          <label htmlFor="urut" className="ml-1 text-sm text-muted-foreground">Urutkan</label>
          <select
            id="urut"
            value={sort}
            onChange={(e) => setSort(e.target.value as 'baru' | 'lama')}
            className="h-10 rounded-lg border border-maroon/15 bg-white px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
          >
            <option value="baru">Terbaru</option>
            <option value="lama">Terlama</option>
          </select>
          <Link
            href="/closing/tambah"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-emas px-4 text-[15px] font-bold text-maroon shadow-sm transition-colors hover:bg-emas-hover focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
          >
            <Plus className="size-4" /> Tambah Closing
          </Link>
        </div>
      </div>

      <Card size="sm" className="border border-maroon/10 bg-white shadow-sm">
        <CardContent className="px-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-maroon/70 uppercase">
              Buku kas · {namaLokasi}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {kas.piutang === 0 && kas.nilai > 0
                ? 'Semua order lunas'
                : `${kas.lunas} dari ${kas.nOrder} order lunas`}
            </p>
          </div>

          <dl className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.14em] text-maroon/70 uppercase">
                Total tagihan
              </dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight text-maroon tabular-nums">
                {fmtRp(kas.nilai)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.14em] text-emerald-700 uppercase">
                Terbayar
              </dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight text-emerald-700 tabular-nums">
                {fmtRp(kas.terbayar)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.14em] text-red-600 uppercase">
                Sisa piutang
              </dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight text-red-600 tabular-nums">
                {fmtRp(kas.piutang)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.14em] text-maroon/70 uppercase">
                Jumlah Hewan Terjual
              </dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight text-maroon tabular-nums">
                {kas.ekor} <span className="text-sm font-medium text-muted-foreground">Ekor Hewan Aqiqah</span>
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 rounded-xl border border-maroon/10 bg-white p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            id="cari"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, HP, ID, SEO…"
            className="h-10 w-full rounded-lg border border-maroon/15 bg-white pr-3 pl-9 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
          />
        </div>
        <div
          role="tablist"
          aria-label="Filter status closing"
          className="-mx-1 flex gap-1 overflow-x-auto px-1 sm:mx-0 sm:ml-auto sm:px-0"
        >
          {tabs.map((t) => {
            const active = filter === t.key
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(t.key)}
                className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm tabular-nums whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none ${
                  active
                    ? 'border-brand bg-brand font-semibold text-white'
                    : 'border-input text-muted-foreground hover:bg-muted'
                }`}
              >
                {t.label}
                <span className={active ? 'opacity-80' : 'text-muted-foreground'}>
                  {t.n}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {rows.length ? (
        <Card className="overflow-hidden border border-maroon/10 py-0 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-maroon/10 bg-maroon/3 px-4 py-3">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-maroon/70 uppercase">
              Daftar closing
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {rows.length} dari {closing.length} · {sort === 'baru' ? 'terbaru dulu' : 'terlama dulu'}
            </p>
          </div>
          <div className="overflow-x-auto">
          <table className="w-full min-w-250 text-left text-[14px]">
            <thead>
              <tr className="sticky top-0 z-10 border-b bg-maroon/4 text-[11px] tracking-[0.14em] text-maroon/60 uppercase backdrop-blur-sm">
                <th scope="col" className="px-4 py-3 font-medium">ID</th>
                <th scope="col" className="px-4 py-3 font-medium">Customer</th>
                <th scope="col" className="px-4 py-3 font-medium">No. HP</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 font-medium">Status Bayar</th>
                <th scope="col" className="px-4 py-3 font-medium">Closer</th>
                <th scope="col" className="px-4 py-3 font-medium">Sumber</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Nilai</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
          {rows.map((l) => {
            const orders = l.orders ?? []
            const isOpen = open === l.id
            const email = closingEmail(l)
            // Status tampil = derivasi order (kolom DB tidak dibaca).
            const st = statusClosing(orders)
            const sb = statusPembayaranClosing(orders, tagihan)
            // Batal tidak punya tenggat nyata — jangan teas deadline-nya.
            const tenggatBaris = st === 'BATAL' ? null : worstTenggat(orders)
            return (
              <Fragment key={l.id}>
              <tr className={`border-b border-maroon/10 transition-colors last:border-0 ${isOpen ? 'bg-emas/7' : 'odd:bg-maroon/2 hover:bg-brand/4'}`}>
                <td className="px-4 py-3 font-mono text-[12px] text-muted-foreground/80" title={String(l.id)}>#{l.id}</td>
                <td className="px-4 py-3">
                  <div className="flex min-w-0 max-w-70 items-center gap-2.5">
                    <span
                      aria-hidden
                      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-bold tracking-wide text-brand"
                    >
                      {initials(l.nama_customer)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-maroon">{l.nama_customer}</p>
                      {email && <p className="truncate text-[12px] text-muted-foreground">{email}</p>}
                      {tenggatBaris && (
                        <p className={`truncate text-[12px] font-medium ${TENGGAT_TEKS[tenggatBaris.tone] ?? 'text-muted-foreground'}`}>
                          {tenggatBaris.text}
                        </p>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums">{l.no_hp}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase whitespace-nowrap ${PILL[st]}`}>
                    {STATUS_LABEL[st]}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase whitespace-nowrap ${PILL_BAYAR[sb]}`}>
                    {sb}
                  </span>
                </td>
                <td className="max-w-40 truncate px-4 py-3 text-muted-foreground" title={closingCloser(l, namaSEO)}>
                  {closingCloser(l, namaSEO)}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                  {l.sic_mappings?.sumber_informasi ?? '—'}
                  {l.kemitraan?.nama ? ` · ${l.kemitraan.nama}` : ''}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-brand tabular-nums">{fmtRp(closingTotal(l))}</td>
                <td className="px-4 py-3 text-right">
                  {orders.length ? (
                    <button
                      type="button"
                      onClick={() => setOpen(isOpen ? null : l.id)}
                      aria-expanded={isOpen}
                      aria-label={isOpen ? `Tutup rincian ${l.nama_customer}` : `Buka rincian ${l.nama_customer}`}
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-emas/60 px-3 text-[14px] font-medium text-maroon transition-colors hover:bg-emas/10 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                    >
                      Rincian
                      <span className="tabular-nums">{orders.length}</span>
                      {isOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                    </button>
                  ) : (
                    <span className="text-sm text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
              {isOpen && (
              <tr className="border-b border-emas/25 bg-emas/4 last:border-0">
                <td colSpan={9} className="border-l-2 border-emas px-4 py-4">
                  <div className="grid gap-x-8 gap-y-3 text-[15px] sm:grid-cols-2 lg:grid-cols-4">
                    <p className="min-w-0"><span className="block text-xs tracking-wide text-muted-foreground uppercase">Email</span><span className="break-all">{email ?? '—'}</span></p>
                    <p className="min-w-0"><span className="block text-xs tracking-wide text-muted-foreground uppercase">Alamat</span><span className="line-clamp-2">{l.alamat}</span></p>
                    <p className="min-w-0"><span className="block text-xs tracking-wide text-muted-foreground uppercase">Jenis</span>{l.jenis_customer ?? '—'}</p>
                    <p className="min-w-0"><span className="block text-xs tracking-wide text-muted-foreground uppercase">Masuk</span><span className="tabular-nums">{fmtDate(l.created_at)}</span></p>
                  </div>
                  <ul className="mt-3 space-y-3 border-t border-dashed pt-3">
                    {orders.map((o) => {
                      const tg = tenggatLabel(o.jadwal_kirim)
                      const tag = tagihan[o.id_pesanan]
                      const va = (riwayat[o.id_pesanan] ?? []).find(
                        (r) => r.status_payment === 'PENDING' && r.va_number,
                      )
                      const lunas = tag?.statusBayar === 'LUNAS'
                      return (
                      <li key={o.id_pesanan} className="text-[15px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium tabular-nums">{fmtDate(o.tanggal_transaksi ?? o.created_at)}</span>
                          <span className="inline-block rounded border border-input px-2 py-0.5 text-xs tracking-widest uppercase">
                            {o.status ?? '—'}
                          </span>
                          <span className="text-muted-foreground">bayar: {o.tipe_pembayaran ?? '—'} · via {o.metode_pembayaran ?? '—'}</span>
                          {tag && (
                            <span className="text-muted-foreground tabular-nums">
                              {lunas ? 'lunas' : `sisa ${fmtRp(tag.sisaBayar)}`}
                              {va ? ` · VA ${va.va_number}` : ''}
                            </span>
                          )}
                          <span className="ml-auto font-semibold tabular-nums">{fmtRp(o.harga_final)}</span>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                          Kirim: {o.jadwal_kirim ? fmtDate(o.jadwal_kirim) : '—'}
                          {o.waktu_tiba ? ` · Tiba: ${fmtDate(o.waktu_tiba)}` : ''}
                          {' · '}
                          <span className={`text-xs font-bold tracking-widest uppercase ${TENGGAT_TEKS[tg.tone] ?? 'text-muted-foreground'}`}>
                            {tg.text}
                          </span>
                          {' · '}
                          <Link href="/orders" className="font-medium text-brand underline-offset-2 hover:underline">
                            Kelola di Pesanan →
                          </Link>
                        </p>
                      </li>
                      )
                    })}
                  </ul>
                </td>
              </tr>
              )}
              </Fragment>
            )
          })}
            </tbody>
          </table>
          </div>
        </Card>
      ) : (
        <Card className="border border-maroon/10 shadow-sm">
          <CardContent className="px-4 py-12 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-brand/10 text-brand">
              <UserPlus className="size-6" aria-hidden />
            </span>
            <p className="mt-4 text-lg font-semibold text-maroon">
              Belum ada closing{filter !== 'semua' ? ` berstatus ${filter}` : ''}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">Tambah closing pertama untuk mulai mencatat order.</p>
            <Link
              href="/closing/tambah"
              className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-full bg-emas px-4 text-[15px] font-bold text-maroon shadow-sm hover:bg-emas-hover"
            >
              <Plus className="size-4" /> Tambah Closing
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
