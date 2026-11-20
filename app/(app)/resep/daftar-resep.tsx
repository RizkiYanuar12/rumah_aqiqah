'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Dialog } from '@base-ui/react/dialog'
import { ChevronDown, ListPlus, Loader2, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { fmtNum } from '@/lib/utils/format'
import CariBahan, { type BahanHit } from './_components/cari-bahan'

export type ResepRow = {
  id_paket: string
  sku: string
  nama_barang: string
  basis: 'PORSI' | 'ANAK' | 'PAKET'
  satuan: string | null
  stock: number
}

export type ResepPaket = {
  id_paket: string
  nama_paket: string
  tipe: string
  anak: string
  jenis: string
  porsi: number
  kategori: string
  is_active: boolean
  rows: ResepRow[]
}

const inputCls =
  'h-9 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'
const btnGhost =
  'inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted disabled:opacity-50'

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
  const [buka, setBuka] = useState<string | null>(null)
  const [bukaNonaktif, setBukaNonaktif] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const [keluarga, setKeluarga] = useState<{ nama: string; ids: string[]; items: ItemKeluarga[] } | null>(
    null,
  )
  const [busyKeluarga, setBusyKeluarga] = useState(false)
  const [errKeluarga, setErrKeluarga] = useState('')

  const { aktif, nonaktif } = useMemo(() => {
    const k = q.trim().toLowerCase()
    const cocok = (v: ResepPaket) =>
      !k ||
      [v.nama_paket, v.tipe, v.anak, v.jenis].some((t) => (t ?? '').toLowerCase().includes(k)) ||
      v.rows.some(
        (r) => r.sku.toLowerCase().includes(k) || r.nama_barang.toLowerCase().includes(k),
      )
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
  }, [groups, q])

  const mencari = q.trim().length > 0
  const aktifGroups = groups.filter((g) => g.is_active)
  const totalBaris = new Set(aktifGroups.flatMap((g) => g.rows.map((r) => r.sku))).size
  const tanpaResep = aktifGroups.filter((g) => g.rows.length === 0).length
  const jumlahNonaktif = groups.length - aktifGroups.length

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
      router.refresh()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan perubahan')
    } finally {
      setBusy(null)
    }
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

  const renderGrup = (gr: Grup, kunci: string) => {
    const key = `${kunci}:${gr.nama}`
    const terbuka = mencari || buka === key
    const bahan = new Set(gr.varian.flatMap((v) => v.rows.map((r) => r.sku))).size
    const tanpa = gr.varian.filter((v) => v.rows.length === 0).length
    return (
      <Card key={key} className="py-0">
        <CardContent className="p-0">
          <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
            <button
              type="button"
              onClick={() => setBuka(buka === key ? null : key)}
              aria-expanded={terbuka}
              className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-left"
            >
              <ChevronDown
                className={`h-5 w-5 shrink-0 text-brand transition-transform ${terbuka ? 'rotate-180' : ''}`}
              />
              <span className="text-lg font-medium">{gr.nama}</span>
              <span className="text-sm text-muted-foreground">
                {gr.varian.length} varian · {bahan} bahan
              </span>
              {tanpa > 0 && (
                <span className="ml-auto rounded border border-red-500 px-2 py-0.5 text-[11px] font-bold tracking-widest text-red-600 uppercase">
                  {tanpa} tanpa resep — order ditolak
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => bukaKeluarga(gr)}
              disabled={!gr.varian.some((v) => v.is_active)}
              title="Isi satu daftar bahan untuk semua varian aktif di keluarga ini"
              className={`${btnGhost} gap-1.5`}
            >
              <ListPlus className="h-4 w-4" />
              Resep
            </button>
          </div>
          {terbuka && (
            <ul className="divide-y border-t">
              {gr.varian.map((v) => (
                <li
                  key={v.id_paket}
                  className={`flex flex-wrap items-center justify-between gap-2 py-2.5 pr-4 pl-12 ${v.is_active ? '' : 'opacity-70'}`}
                >
                  <span className="min-w-0">
                    <span className="font-medium">{detailVarian(v) || '—'}</span>
                    <span className="ml-2 text-sm text-muted-foreground">
                      {v.porsi ? `${v.porsi} porsi` : ''} · {v.rows.length} bahan
                    </span>
                    {v.rows.length === 0 && v.is_active && (
                      <span className="ml-2 rounded border border-red-500 px-2 py-0.5 text-[11px] font-bold tracking-widest text-red-600 uppercase">
                        Tanpa resep
                      </span>
                    )}
                    {!v.is_active && (
                      <span className="ml-2 rounded bg-muted px-2 py-0.5 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                        Nonaktif
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Link
                      href={`/resep/${v.id_paket}${lokasi ? `?lokasi=${encodeURIComponent(lokasi)}` : ''}`}
                      className={btnGhost}
                    >
                      <Pencil className="mr-1.5 h-4 w-4" />
                      Edit resep
                    </Link>
                    <button
                      type="button"
                      disabled={busy === v.id_paket}
                      onClick={() => kirim(v, 'PATCH')}
                      title={v.is_active ? 'Nonaktifkan paket' : 'Aktifkan paket'}
                      className={`${btnGhost} gap-1.5`}
                    >
                      {busy === v.id_paket ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Power className="h-4 w-4" />
                      )}
                      {v.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                    <button
                      type="button"
                      disabled={busy === v.id_paket}
                      onClick={() => kirim(v, 'DELETE')}
                      title="Hapus permanen (hanya jika belum dipakai pesanan)"
                      aria-label="Hapus paket permanen"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-input text-muted-foreground hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">
            Resep · {namaLokasi}
          </p>
          <h1 className="mt-1 font-heading text-4xl font-semibold tracking-[-0.03em] text-maroon">
            Resep Paket
          </h1>
          <span aria-hidden className="mt-2 block h-1 w-12 rounded-full bg-gradient-to-r from-brand to-emas" />
          <p className="mt-3 text-sm text-muted-foreground">
            {namaLokasi} · {aktifGroups.length} paket aktif · {totalBaris} jenis bahan
            {tanpaResep > 0 && ` · ${tanpaResep} paket tanpa resep`}
            {jumlahNonaktif > 0 && ` · ${jumlahNonaktif} nonaktif`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/resep/tambah"
            className="inline-flex h-9 items-center rounded-lg bg-brand px-3 text-[15px] font-semibold text-white hover:opacity-90"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Tambah Paket
          </Link>
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari paket, tipe, jenis, SKU…"
              className={`${inputCls} w-72 pl-9`}
            />
          </div>
        </div>
      </div>

      {err && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {err}
        </p>
      )}

      {aktif.length ? (
        <div className="space-y-4">{aktif.map((gr) => renderGrup(gr, 'aktif'))}</div>
      ) : (
        <Card>
          <CardContent className="px-4 py-10 text-center">
            <p className="text-lg font-medium">Tidak ada paket aktif cocok</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {mencari ? 'Coba kata kunci lain.' : 'Paket aktif belum ada.'}
            </p>
          </CardContent>
        </Card>
      )}

      {nonaktif.length > 0 && (
        <Card className="py-0">
          <CardContent className="p-0">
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
              <span className="ml-auto text-sm text-muted-foreground">
                Tidak tampil saat membuat pesanan
              </span>
            </button>
            {(bukaNonaktif || (mencari && aktif.length === 0)) && (
              <div className="space-y-3 border-t p-3">
                {nonaktif.map((gr) => renderGrup(gr, 'nonaktif'))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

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
                <CariBahan onTambah={tambahItem} />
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
