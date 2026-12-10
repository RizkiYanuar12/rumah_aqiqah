'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Dialog } from '@base-ui/react/dialog'
import {
  ChevronDown,
  Download,
  Heart,
  Layers,
  ListPlus,
  Loader2,
  Mars,
  Package,
  Pencil,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Trash2,
  Venus,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import type { ResepPaket, ResepRow } from '@/lib/resep-types'
import { fmtNum } from '@/lib/utils/format'
import CariBahan, { type BahanHit } from './_components/cari-bahan'

const inputCls =
  'h-9 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'
const btnGhost =
  'inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted disabled:opacity-50'
const btnGhostSm =
  'inline-flex h-8 items-center gap-1.5 rounded-lg border border-input px-2.5 text-sm hover:bg-muted disabled:opacity-50'
const btnMarun =
  'inline-flex h-9 items-center rounded-lg bg-brand px-3 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50'
const btnIkon =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-input text-muted-foreground hover:bg-muted disabled:opacity-50'

const norm = (s?: string) => (s ?? '').toLowerCase().trim()
const rapi = (s?: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

export function detailVarian(v: ResepPaket): string {
  return [v.tipe && `Tipe ${v.tipe}`, rapi(v.anak), rapi(v.jenis)].filter(Boolean).join(' · ')
}

type Grup = { nama: string; varian: ResepPaket[] }

type ItemKeluarga = {
  sku: string
  nama_barang: string
  basis: ResepRow['basis']
  satuan: string | null
  stock: number
}

const LABEL_BASIS: Record<string, string> = { PORSI: 'Per porsi', ANAK: 'Per anak', PAKET: 'Per paket' }

const genderTone = (jenis: string) =>
  norm(jenis) === 'jantan'
    ? 'border-sky-200 bg-sky-50 text-sky-700'
    : norm(jenis) === 'betina'
      ? 'border-pink-200 bg-pink-50 text-pink-700'
      : 'border-border bg-muted text-muted-foreground'

function StatusChip({ aktif }: { aktif: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
        aktif ? 'bg-emerald-50 text-emerald-700' : 'bg-muted text-muted-foreground'
      }`}
    >
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${aktif ? 'bg-emerald-500' : 'bg-muted-foreground'}`} />
      {aktif ? 'Aktif' : 'Nonaktif'}
    </span>
  )
}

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
  tone: 'brand' | 'sky' | 'pink' | 'amber'
}) {
  const warna = {
    brand: 'bg-brand/10 text-brand',
    sky: 'bg-sky-50 text-sky-600',
    pink: 'bg-pink-50 text-pink-600',
    amber: 'bg-emas/15 text-[#8a6700]',
  }[tone]
  return (
    <div className="relative rounded-xl border bg-card px-4 py-3">
      <p className="text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
        {value} <span className="text-sm font-normal text-muted-foreground">{sub}</span>
      </p>
      <span aria-hidden className={`absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-lg ${warna}`}>
        <Icon className="h-4.5 w-4.5" />
      </span>
    </div>
  )
}

export default function DaftarResep({
  initialGroups,
  namaLokasi,
  lokasi,
}: {
  initialGroups: ResepPaket[]
  namaLokasi: string
  lokasi?: string
}) {
  const router = useRouter()
  const [prevInitial, setPrevInitial] = useState(initialGroups)
  const [groups, setGroups] = useState(initialGroups)
  if (prevInitial !== initialGroups) {
    setPrevInitial(initialGroups)
    setGroups(initialGroups)
  }
  const [q, setQ] = useState('')
  const [gender, setGender] = useState<'semua' | 'jantan' | 'betina'>('semua')
  const [buka, setBuka] = useState<string | null>(() => initialGroups.find((g) => g.is_active)?.nama_paket ?? null)
  const [penuh, setPenuh] = useState<Record<string, boolean>>({})
  const [pilih, setPilih] = useState<Set<string>>(new Set())
  const [bukaNonaktif, setBukaNonaktif] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [busyMassal, setBusyMassal] = useState(false)
  const [err, setErr] = useState('')
  const [keluarga, setKeluarga] = useState<{ nama: string; ids: string[]; items: ItemKeluarga[] } | null>(
    null,
  )
  const [busyKeluarga, setBusyKeluarga] = useState(false)
  const [errKeluarga, setErrKeluarga] = useState('')

  const qLokasi = lokasi ? `?lokasi=${encodeURIComponent(lokasi)}` : ''

  const { aktif, nonaktif } = useMemo(() => {
    const k = q.trim().toLowerCase()
    const cocok = (v: ResepPaket) => {
      if (gender !== 'semua' && norm(v.jenis) !== gender) return false
      return (
        !k ||
        [v.nama_paket, v.tipe, v.anak, v.jenis].some((t) => (t ?? '').toLowerCase().includes(k)) ||
        v.rows.some((r) => r.sku.toLowerCase().includes(k) || r.nama_barang.toLowerCase().includes(k))
      )
    }
    const build = (list: ResepPaket[]): Grup[] => {
      const m = new Map<string, ResepPaket[]>()
      for (const g of list) {
        if (!cocok(g)) continue
        m.set(g.nama_paket, [...(m.get(g.nama_paket) ?? []), g])
      }
      return [...m.entries()].map(([nama, varian]) => ({
        nama,
        varian: varian.sort((a, b) => (a.porsi || 0) - (b.porsi || 0)),
      }))
    }
    return {
      aktif: build(groups.filter((g) => g.is_active)),
      nonaktif: build(groups.filter((g) => !g.is_active)),
    }
  }, [groups, q, gender])

  const mencari = q.trim().length > 0
  const aktifSemua = groups.filter((g) => g.is_active)
  const totalBaris = new Set(aktifSemua.flatMap((g) => g.rows.map((r) => r.sku))).size
  const jumlahJantan = aktifSemua.filter((g) => norm(g.jenis) === 'jantan').length
  const jumlahBetina = aktifSemua.filter((g) => norm(g.jenis) === 'betina').length
  const jumlahNonaktif = groups.length - aktifSemua.length

  const idTampil = new Set(aktif.flatMap((gr) => gr.varian.map((v) => v.id_paket)))
  const terpilih = [...pilih].filter((id) => idTampil.has(id))
  const semuaTerpilih = idTampil.size > 0 && terpilih.length === idTampil.size

  const kirim = async (v: ResepPaket, method: 'PATCH' | 'DELETE') => {
    if (method === 'DELETE' && !confirm(`Hapus permanen ${detailVarian(v) || v.nama_paket}?`)) {
      return
    }
    setBusy(v.id_paket)
    setErr('')
    try {
      const res = await fetch('/api/resep/paket', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          method === 'PATCH' ? { id: v.id_paket, aktif: !v.is_active } : { id: v.id_paket },
        ),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => null)
        throw new Error(j?.error ?? `Gagal (${res.status})`)
      }
      if (method === 'PATCH' && v.is_active) setBukaNonaktif(true)
      setPilih((s) => {
        const n = new Set(s)
        n.delete(v.id_paket)
        return n
      })
      router.refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan perubahan')
    } finally {
      setBusy(null)
    }
  }

  const nonaktifkanTerpilih = async () => {
    if (!terpilih.length) return
    setBusyMassal(true)
    setErr('')
    try {
      for (const id of terpilih) {
        const res = await fetch('/api/resep/paket', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, aktif: false }),
        })
        if (!res.ok) {
          const j = await res.json().catch(() => null)
          throw new Error(j?.error ?? `Gagal (${res.status})`)
        }
      }
      setPilih(new Set())
      setBukaNonaktif(true)
      router.refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menonaktifkan paket')
    } finally {
      setBusyMassal(false)
    }
  }

  const eksporCsv = () => {
    const baris: string[][] = [['Paket', 'Tipe', 'Anak', 'Jenis hewan', 'Porsi', 'Bahan', 'Status']]
    for (const gr of aktif) {
      for (const v of gr.varian) {
        baris.push([
          gr.nama,
          v.tipe ?? '',
          rapi(v.anak) ?? '',
          rapi(v.jenis) ?? '',
          v.porsi ? String(v.porsi) : '',
          v.rows.map((r) => r.nama_barang).join(' | '),
          v.is_active ? 'Aktif' : 'Nonaktif',
        ])
      }
    }
    const csv = baris
      .map((b) => b.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `resep-paket-${namaLokasi.toLowerCase().replace(/\s+/g, '-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const bukaKeluarga = (gr: Grup) => {
    const varian = gr.varian.filter((v) => v.is_active)
    const union = new Map<string, ItemKeluarga>()
    for (const v of varian) {
      for (const r of v.rows) {
        if (!union.has(r.sku)) {
          union.set(r.sku, {
            sku: r.sku,
            nama_barang: r.nama_barang,
            basis: r.basis,
            satuan: r.satuan,
            stock: r.stock,
          })
        }
      }
    }
    setErrKeluarga('')
    setKeluarga({ nama: gr.nama, ids: varian.map((v) => v.id_paket), items: [...union.values()] })
  }

  const tambahItem = (sku: string, hit: BahanHit | null) => {
    const kode = (hit?.sku ?? sku).trim()
    if (!kode) throw new Error('Pilih barang dulu')
    if (keluarga?.items.some((i) => i.sku === kode)) throw new Error('Bahan ini sudah ada di daftar')
    const basis: ResepRow['basis'] =
      hit?.basis === 'ANAK' || hit?.basis === 'PAKET' ? hit.basis : 'PORSI'
    setKeluarga((k) =>
      k
        ? {
            ...k,
            items: [
              ...k.items,
              {
                sku: kode,
                nama_barang: hit?.nama_barang ?? kode,
                basis,
                satuan: hit?.satuan ?? null,
                stock: hit?.stock ?? 0,
              },
            ],
          }
        : k,
    )
  }

  const hapusItem = (sku: string) => {
    setKeluarga((k) => (k ? { ...k, items: k.items.filter((i) => i.sku !== sku) } : k))
  }

  const simpanKeluarga = async () => {
    if (!keluarga) return
    setBusyKeluarga(true)
    setErrKeluarga('')
    try {
      const res = await fetch('/api/resep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: keluarga.ids, skus: keluarga.items.map((i) => i.sku) }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => null)
        throw new Error(j?.error ?? `Gagal (${res.status})`)
      }
      setKeluarga(null)
      router.refresh()
    } catch (e) {
      setErrKeluarga(e instanceof Error ? e.message : 'Gagal menyimpan resep')
    } finally {
      setBusyKeluarga(false)
    }
  }

  const togglePilih = (id: string) => {
    setPilih((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  const toggleSemua = () => {
    setPilih(semuaTerpilih ? new Set() : new Set(idTampil))
  }

  const renderBaris = (v: ResepPaket, kunci: string) => {
    const aktifV = kunci === 'aktif'
    return (
      <tr key={v.id_paket} className={`border-b last:border-0 ${aktifV ? 'hover:bg-muted/20' : 'opacity-80'}`}>
        <td className="px-4 py-3 align-top">
          {aktifV ? (
            <input
              type="checkbox"
              checked={pilih.has(v.id_paket)}
              onChange={() => togglePilih(v.id_paket)}
              aria-label={`Pilih ${detailVarian(v) || v.nama_paket}`}
              className="h-4 w-4 accent-brand"
            />
          ) : null}
        </td>
        <td className="px-4 py-3 align-top">
          <p className="font-medium text-foreground">Tipe {v.tipe || '—'}</p>
          <p className="text-xs text-muted-foreground">{rapi(v.anak) || '—'}</p>
        </td>
        <td className="px-4 py-3 align-top">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${genderTone(v.jenis)}`}>
            {norm(v.jenis) === 'jantan' ? (
              <Mars aria-hidden className="h-3 w-3" />
            ) : norm(v.jenis) === 'betina' ? (
              <Venus aria-hidden className="h-3 w-3" />
            ) : null}
            {rapi(v.jenis) || '—'}
          </span>
        </td>
        <td className="px-4 py-3 align-top tabular-nums">{v.porsi ? `${v.porsi} Porsi` : '—'}</td>
        <td className="px-4 py-3 align-top">
          {v.rows.length ? (
            <div className="flex max-w-md flex-wrap gap-1">
              {v.rows.map((r) => (
                <span
                  key={r.sku}
                  title={r.sku}
                  className="rounded-md bg-muted px-2 py-0.5 text-xs text-foreground/80"
                >
                  {r.nama_barang}
                </span>
              ))}
            </div>
          ) : (
            <span className="text-xs font-medium text-[#8a6700]">Tanpa resep — order ditolak</span>
          )}
        </td>
        <td className="px-4 py-3 align-top">
          <StatusChip aktif={v.is_active} />
        </td>
        <td className="px-4 py-3 align-top">
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <Link
              href={`/resep/${v.id_paket}${qLokasi}`}
              title="Edit resep"
              className={btnGhostSm}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit resep
            </Link>
            <button
              type="button"
              disabled={busy === v.id_paket || busyMassal}
              onClick={() => kirim(v, 'PATCH')}
              title={v.is_active ? 'Nonaktifkan paket' : 'Aktifkan paket'}
              aria-label={v.is_active ? `Nonaktifkan ${detailVarian(v)}` : `Aktifkan ${detailVarian(v)}`}
              className={btnIkon}
            >
              {busy === v.id_paket ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
            </button>
            <button
              type="button"
              disabled={busy === v.id_paket || busyMassal}
              onClick={() => kirim(v, 'DELETE')}
              title="Hapus permanen (hanya jika belum dipakai pesanan)"
              aria-label={`Hapus permanen ${detailVarian(v)}`}
              className={`${btnIkon} hover:border-red-300 hover:bg-red-50 hover:text-red-600`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </td>
      </tr>
    )
  }

  const renderGrup = (gr: Grup, kunci: string) => {
    const key = `${kunci}:${gr.nama}`
    const terbuka = mencari || buka === gr.nama
    const bahan = new Set(gr.varian.flatMap((v) => v.rows.map((r) => r.sku))).size
    const tanpa = gr.varian.filter((v) => v.rows.length === 0).length
    const penuhGr = penuh[key] || false
    const varianTampil = penuhGr ? gr.varian : gr.varian.slice(0, 8)
    return (
      <div key={key} className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
          <button
            type="button"
            onClick={() => setBuka(buka === gr.nama ? null : gr.nama)}
            aria-expanded={terbuka}
            className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-left"
          >
            <ChevronDown
              className={`h-4.5 w-4.5 shrink-0 text-muted-foreground transition-transform ${terbuka ? 'rotate-180' : ''}`}
            />
            <span className="text-sm font-semibold tracking-wide text-foreground uppercase">{gr.nama}</span>
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {gr.varian.length} varian
            </span>
            <span className="rounded-md bg-emas/15 px-2 py-0.5 text-xs font-medium text-[#8a6700]">
              {bahan} bahan baku
            </span>
            {tanpa > 0 && (
              <span className="rounded-md border border-red-300 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-red-600 uppercase">
                {tanpa} tanpa resep
              </span>
            )}
          </button>
          <div className="flex items-center gap-1.5">
            {!terbuka && (
              <button
                type="button"
                onClick={() => setBuka(gr.nama)}
                className={btnGhostSm}
              >
                Buka Detail
              </button>
            )}
            <Link href={`/resep/tambah${qLokasi}`} className={btnGhostSm}>
              <Plus className="h-3.5 w-3.5" />
              Tambah Varian
            </Link>
            <button
              type="button"
              onClick={() => bukaKeluarga(gr)}
              disabled={!gr.varian.some((v) => v.is_active)}
              title="Terapkan satu daftar bahan ke semua varian aktif di keluarga ini"
              aria-label={`Terapkan resep keluarga ${gr.nama}`}
              className={btnIkon}
            >
              <ListPlus className="h-4 w-4" />
            </button>
          </div>
        </div>
        {terbuka && (
          <>
            <div className="overflow-x-auto border-t">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead>
                  <tr className="bg-muted/30 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                    <th className="w-10 px-4 py-2.5" />
                    <th className="px-4 py-2.5">Tipe / Varian</th>
                    <th className="px-4 py-2.5">Jenis Hewan</th>
                    <th className="px-4 py-2.5">Porsi Masakan</th>
                    <th className="px-4 py-2.5">Estimasi Komposisi Bahan</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>{varianTampil.map((v) => renderBaris(v, kunci))}</tbody>
              </table>
            </div>
            {gr.varian.length > 8 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 text-xs text-muted-foreground">
                <span>
                  Menampilkan {varianTampil.length} dari {gr.varian.length} varian paket
                </span>
                <button
                  type="button"
                  onClick={() => setPenuh((p) => ({ ...p, [key]: !penuhGr }))}
                  className="font-medium text-brand hover:underline"
                >
                  {penuhGr ? 'Ringkas varian' : `Lihat semua varian (${gr.varian.length})`}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Paket Aktif" value={aktifSemua.length} sub="paket" icon={Package} tone="brand" />
        <StatCard label="Varian Jantan" value={jumlahJantan} sub="pilihan" icon={ShieldCheck} tone="sky" />
        <StatCard label="Varian Betina" value={jumlahBetina} sub="pilihan" icon={Heart} tone="pink" />
        <StatCard label="Total Jenis Bahan" value={totalBaris} sub="bahan terkatalog" icon={Layers} tone="amber" />
      </div>

      <Card className="py-0">
        <CardContent className="p-0">
          <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] uppercase">
                <span className="text-brand">Resep</span>
                <span className="text-muted-foreground">·</span>
                <span className="text-muted-foreground">{namaLokasi}</span>
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">Resep Paket</h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {namaLokasi}
                </span>
                <span aria-hidden>·</span>
                <span>{aktifSemua.length} paket aktif</span>
                <span aria-hidden>·</span>
                <span>{totalBaris} jenis bahan masakan</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Cari paket, tipe, jenis, SKU…"
                  aria-label="Cari paket, tipe, jenis, SKU"
                  className={`${inputCls} w-64 pl-9`}
                />
              </div>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as typeof gender)}
                aria-label="Filter jenis hewan"
                className={inputCls}
              >
                <option value="semua">Semua Jantan &amp; Betina</option>
                <option value="jantan">Jantan</option>
                <option value="betina">Betina</option>
              </select>
              <button type="button" onClick={eksporCsv} className={btnGhost}>
                <Download className="mr-1.5 h-4 w-4" />
                Unduh Excel
              </button>
              <Link href={`/resep/tambah${qLokasi}`} className={btnMarun}>
                <Plus className="mr-1.5 h-4 w-4" />
                Tambah Paket
              </Link>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 border-t px-5 py-3">
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={semuaTerpilih}
                onChange={toggleSemua}
                aria-label="Pilih semua varian untuk tindakan massal"
                className="h-4 w-4 accent-brand"
              />
              Pilih semua varian untuk tindakan massal
            </label>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Tindakan:</span>
              <button
                type="button"
                disabled={!terpilih.length || busyMassal}
                onClick={nonaktifkanTerpilih}
                className={btnGhostSm}
              >
                {busyMassal ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />}
                Nonaktifkan Terpilih{terpilih.length ? ` (${terpilih.length})` : ''}
              </button>
            </div>
          </div>

          {err && (
            <p role="alert" className="mx-5 mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {err}
            </p>
          )}

          <div className="space-y-3 border-t bg-muted/10 p-3">
            {aktif.length ? (
              aktif.map((gr) => renderGrup(gr, 'aktif'))
            ) : (
              <div className="rounded-xl border bg-card px-4 py-10 text-center">
                <p className="text-lg font-medium">Tidak ada paket aktif cocok</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {mencari || gender !== 'semua' ? 'Coba ubah kata kunci atau filter.' : 'Paket aktif belum ada.'}
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {nonaktif.length > 0 && (
        <div className="overflow-hidden rounded-xl border bg-card">
          <button
            type="button"
            onClick={() => setBukaNonaktif((b) => !b)}
            aria-expanded={bukaNonaktif}
            className="flex w-full items-center gap-3 px-4 py-3 text-left"
          >
            <ChevronDown
              className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${bukaNonaktif ? 'rotate-180' : ''}`}
            />
            <span className="text-base font-medium">Paket nonaktif</span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              {jumlahNonaktif}
            </span>
            <span className="ml-auto text-sm text-muted-foreground">Tidak tampil saat membuat pesanan</span>
          </button>
          {(bukaNonaktif || (mencari && aktif.length === 0)) && (
            <div className="space-y-3 border-t bg-muted/10 p-3">
              {nonaktif.map((gr) => renderGrup(gr, 'nonaktif'))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1 text-xs text-muted-foreground">
        <span>© {new Date().getFullYear()} Rumah Aqiqah Indonesia. Sistem Manajemen Operasional &amp; Resep Paket</span>
        <span>Bantuan Operasional · Log Perubahan SKU</span>
      </div>

      <Dialog.Root
        open={keluarga !== null}
        onOpenChange={(v) => !v && !busyKeluarga && setKeluarga(null)}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl bg-background shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b px-5 py-3">
              <Dialog.Title className="font-heading text-lg font-semibold tracking-tight text-maroon">
                Resep {keluarga?.nama}
              </Dialog.Title>
              <Dialog.Close className="inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted">
                Tutup
              </Dialog.Close>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <p className="text-sm text-muted-foreground">
                Daftar ini diterapkan ke {keluarga?.ids.length ?? 0} varian aktif. Resep per-varian
                akan ditimpa; varian nonaktif tidak disentuh.
              </p>
              {keluarga?.items.length ? (
                <ul className="mt-3 divide-y rounded-lg border">
                  {keluarga.items.map((it) => (
                    <li key={it.sku} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                      <span className="font-medium">{it.nama_barang}</span>
                      <span className="text-sm text-muted-foreground">{it.sku}</span>
                      <span className="text-sm text-muted-foreground">
                        {LABEL_BASIS[it.basis] ?? 'Per porsi'}
                      </span>
                      <span className="text-sm text-muted-foreground tabular-nums">
                        stok {fmtNum(it.stock)}
                      </span>
                      <button
                        type="button"
                        onClick={() => hapusItem(it.sku)}
                        className="ml-auto inline-flex h-8 items-center rounded-lg border border-red-500 px-2.5 text-sm text-red-600 hover:bg-red-50"
                      >
                        Hapus
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 rounded-lg border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
                  Belum ada bahan — tambah di bawah.
                </p>
              )}
              <div className="mt-3">
                <CariBahan onTambah={tambahItem} lokasi={lokasi} />
              </div>
              {errKeluarga && (
                <p role="alert" className="mt-2 text-sm text-red-600">
                  {errKeluarga}
                </p>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 border-t px-5 py-3">
              <Dialog.Close className={btnGhost} disabled={busyKeluarga}>
                Batal
              </Dialog.Close>
              <button
                type="button"
                disabled={busyKeluarga}
                onClick={simpanKeluarga}
                className="inline-flex h-9 items-center rounded-lg bg-brand px-3 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {busyKeluarga && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                Terapkan ke {keluarga?.ids.length ?? 0} varian
              </button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
