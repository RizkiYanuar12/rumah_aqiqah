'use client'

import { Fragment, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { fmtRp } from '@/lib/utils/format'
import type { HargaJualGridRow, HppKomponenOpt, HppPriceView } from '@/lib/hpp-types'

type GridRow = HargaJualGridRow
type EditState = { jenis: 'hpp' | 'baris'; key: string } | null

async function kirim(url: string, method: string, body: object): Promise<void> {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const j = await res.json().catch(() => null)
    throw new Error(j?.error ?? `Gagal (${res.status})`)
  }
}

const inputCls =
  'h-9 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'
const btnMarun =
  'inline-flex h-9 items-center rounded-lg bg-brand px-3 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50'
const btnGhost =
  'inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted disabled:opacity-50'

const KATEGORI_GRID = new Set(['HEWAN', 'MASAKAN', 'NASIBOX'])
const KATEGORI_UNIT = new Set(['ONGKIR', 'DEKORASI'])
const normKategori = (k: string) => k.toUpperCase().replace(/[^A-Z]/g, '')

function barisMasterAktif(rows: HppPriceView[], id: string, tanggal: string): HppPriceView | undefined {
  return rows
    .filter((r) => r.hpp_components_id === id)
    .filter((r) => (!r.berlaku_mulai || r.berlaku_mulai <= tanggal) && (!r.berlaku_sampai || r.berlaku_sampai >= tanggal))
    .sort((a, b) => String(b.berlaku_mulai ?? '').localeCompare(String(a.berlaku_mulai ?? '')))[0]
}

const keyBaris = (r: GridRow) => `${r.hpp_components_id}|${r.tipe}|${r.porsi}|${r.berlaku_mulai ?? ''}`

function Badge({ children, tone = 'gray' }: { children: React.ReactNode; tone?: 'gray' | 'pink' | 'amber' }) {
  const cls =
    tone === 'pink'
      ? 'bg-brand/10 text-brand'
      : tone === 'amber'
        ? 'bg-emas/15 text-[#8a6700]'
        : 'bg-muted text-muted-foreground'
  return <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${cls}`}>{children}</span>
}

// === Baris induk: HPP komponen ===
function BarisInduk({
  k,
  aktif,
  idLokasi,
  tanggal,
  mode,
  onEdit,
  onSelesai,
  anakCount,
}: {
  k: HppKomponenOpt
  aktif?: HppPriceView
  idLokasi: string
  tanggal: string
  mode: boolean
  onEdit: () => void
  onSelesai: () => void
  anakCount: number
}) {
  const unit = KATEGORI_UNIT.has(normKategori(k.kategori))
  const [hpp, setHpp] = useState(aktif ? String(aktif.hpp_satuan) : '')
  const [jual, setJual] = useState(unit && aktif?.harga_jual != null ? String(aktif.harga_jual) : '')
  const [mulai, setMulai] = useState(tanggal)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const simpan = async () => {
    setBusy(true)
    setErr('')
    try {
      await kirim('/api/hpp', 'PUT', {
        hpp_components_id: k.id,
        id_lokasi: idLokasi,
        hpp_satuan: Number(hpp),
        harga_jual: unit && jual !== '' ? Number(jual) : undefined,
        berlaku_mulai: mulai,
      })
      onSelesai()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setBusy(false)
    }
  }

  return (
    <tr className="bg-maroon/0.04">
      <td colSpan={5} className="px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-maroon">{k.nama_komponen}</span>
              <Badge>{k.kategori}</Badge>
              {anakCount === 0 && <Badge tone="amber">Belum ada harga jual</Badge>}
            </div>
            {mode ? (
              <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg border bg-white/70 p-3 sm:grid-cols-4">
                <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                  HPP satuan
                  <input
                    value={hpp}
                    onChange={(e) => setHpp(e.target.value)}
                    inputMode="numeric"
                    placeholder="contoh: 15000"
                    aria-label={`HPP ${k.nama_komponen}`}
                    className={`${inputCls} w-full text-right tabular-nums`}
                  />
                </label>
                {unit && (
                  <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                    Harga jual / unit
                    <input
                      value={jual}
                      onChange={(e) => setJual(e.target.value)}
                      inputMode="numeric"
                      placeholder="per unit"
                      aria-label={`Harga jual per unit ${k.nama_komponen}`}
                      className={`${inputCls} w-full text-right tabular-nums`}
                    />
                  </label>
                )}
                <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                  Berlaku mulai
                  <input
                    type="date"
                    value={mulai}
                    onChange={(e) => setMulai(e.target.value)}
                    aria-label={`Berlaku mulai HPP ${k.nama_komponen}`}
                    className={`${inputCls} w-full`}
                  />
                </label>
                <div className="flex items-end gap-2">
                  <button type="button" disabled={busy || !hpp} onClick={simpan} className={btnMarun}>Simpan</button>
                  <button type="button" disabled={busy} onClick={onEdit} className={btnGhost}>Batal</button>
                </div>
              </div>
            ) : (
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span>
                  <span className="text-muted-foreground">HPP: </span>
                  {aktif ? (
                    <span className="font-semibold tabular-nums">{fmtRp(aktif.hpp_satuan)}</span>
                  ) : (
                    <span className="italic text-muted-foreground">belum diset</span>
                  )}
                </span>
                {unit && (
                  <span>
                    <span className="text-muted-foreground">Harga/unit: </span>
                    {aktif?.harga_jual != null ? (
                      <span className="font-semibold tabular-nums">{fmtRp(aktif.harga_jual)}</span>
                    ) : (
                      <span className="italic text-muted-foreground">—</span>
                    )}
                  </span>
                )}
                {aktif?.berlaku_mulai && (
                  <span className="text-xs text-muted-foreground">
                    berlaku {aktif.berlaku_mulai}{aktif.berlaku_sampai ? ` → ${aktif.berlaku_sampai}` : ''}
                  </span>
                )}
              </div>
            )}
            {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
          </div>
          {!mode && (
            <button type="button" onClick={onEdit} className={btnGhost} aria-label={`Edit HPP ${k.nama_komponen}`}>
              <Pencil size={15} className="mr-1.5" /> Edit
            </button>
          )}
        </div>
      </td>
    </tr>
  )
}

// === Baris anak: harga jual ===
function BarisAnak({
  r,
  nama,
  idLokasi,
  mode,
  onEdit,
  onSelesai,
}: {
  r: GridRow
  nama: string
  idLokasi: string
  mode: boolean
  onEdit: () => void
  onSelesai: () => void
}) {
  const [tipe, setTipe] = useState(r.tipe)
  const [porsi, setPorsi] = useState(String(r.porsi))
  const [harga, setHarga] = useState(String(r.harga_jual))
  const [mulai, setMulai] = useState(r.berlaku_mulai ?? '')
  const [sampai, setSampai] = useState(r.berlaku_sampai ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const kunci = {
    hpp_components_id: r.hpp_components_id,
    id_lokasi: idLokasi,
    tipe: r.tipe,
    porsi: r.porsi,
    berlaku_mulai: r.berlaku_mulai ?? '',
  }

  const simpan = async () => {
    setBusy(true)
    setErr('')
    try {
      await kirim('/api/hpp/jual', 'POST', {
        ...kunci,
        kunci_lama: { tipe: r.tipe, porsi: r.porsi, berlaku_mulai: r.berlaku_mulai ?? '' },
        tipe,
        porsi: Number(porsi),
        harga_jual: Number(harga),
        berlaku_mulai: mulai,
        berlaku_sampai: sampai || null,
      })
      onSelesai()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setBusy(false)
    }
  }

  const hapus = async () => {
    if (!confirm(`Hapus harga ${nama} tipe ${r.tipe} porsi ${r.porsi}?`)) return
    setBusy(true)
    setErr('')
    try {
      await kirim('/api/hpp/jual', 'DELETE', kunci)
      onSelesai()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menghapus')
    } finally {
      setBusy(false)
    }
  }

  return (
    <tr className={`border-b last:border-0 ${mode ? 'bg-[#fff8fb]' : 'hover:bg-muted/30'}`}>
      <td className="px-4 py-2.5 pl-8">
        {mode ? (
          <input value={tipe} onChange={(e) => setTipe(e.target.value)} aria-label={`Tipe ${nama}`} className={`${inputCls} w-24`} />
        ) : (
          <span className="inline-flex rounded-md bg-brand/10 px-2 py-0.5 text-sm font-medium text-brand">{r.tipe}</span>
        )}
      </td>
      <td className="px-4 py-2.5 text-right tabular-nums">
        {mode ? (
          <input value={porsi} onChange={(e) => setPorsi(e.target.value)} inputMode="numeric" aria-label={`Porsi ${nama}`} className={`${inputCls} w-20 text-right tabular-nums`} />
        ) : (
          <span>{r.porsi} <span className="text-xs text-muted-foreground">porsi</span></span>
        )}
      </td>
      <td className="px-4 py-2.5 text-right tabular-nums">
        {mode ? (
          <input value={harga} onChange={(e) => setHarga(e.target.value)} inputMode="numeric" aria-label={`Harga jual ${nama}`} className={`${inputCls} w-36 text-right tabular-nums`} />
        ) : (
          <span className="font-medium">{fmtRp(r.harga_jual)}</span>
        )}
      </td>
      <td className="px-4 py-2.5 text-sm">
        {mode ? (
          <input type="date" value={mulai} onChange={(e) => setMulai(e.target.value)} aria-label={`Tanggal mulai ${nama}`} className={`${inputCls} w-40`} />
        ) : (
          <span className="text-muted-foreground">{r.berlaku_mulai ?? '—'}</span>
        )}
      </td>
      <td className="px-4 py-2.5 text-sm">
        {mode ? (
          <input type="date" value={sampai} onChange={(e) => setSampai(e.target.value)} aria-label={`Berlaku s.d. ${nama}`} className={`${inputCls} w-40`} />
        ) : (
          <span className="text-muted-foreground">{r.berlaku_sampai ?? '—'}</span>
        )}
      </td>
      <td className="px-4 py-2.5">
        {mode ? (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy} onClick={simpan} className={btnMarun}>Simpan</button>
            <button type="button" disabled={busy} onClick={onEdit} className={btnGhost}>Batal</button>
            <button type="button" disabled={busy} onClick={hapus} className="inline-flex h-9 items-center rounded-lg border border-red-500 px-3 text-[15px] text-red-600 hover:bg-red-50 disabled:opacity-50">Hapus</button>
          </div>
        ) : (
          <button type="button" onClick={onEdit} className={btnGhost} aria-label={`Edit harga ${nama}`}>
            <Pencil size={15} className="mr-1.5" /> Edit
          </button>
        )}
        {err && <p className="mt-1 text-sm text-red-600">{err}</p>}
      </td>
    </tr>
  )
}

// === Form tambah ===
function FormTambah({
  komponen,
  tanggal,
  idLokasi,
  onDone,
}: {
  komponen: HppKomponenOpt[]
  tanggal: string
  idLokasi: string
  onDone: () => void
}) {
  const [id, setId] = useState('')
  const [tipe, setTipe] = useState('')
  const [porsi, setPorsi] = useState('')
  const [harga, setHarga] = useState('')
  const [mulai, setMulai] = useState(tanggal)
  const [sampai, setSampai] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const simpan = async () => {
    setBusy(true)
    setErr('')
    try {
      await kirim('/api/hpp/jual', 'POST', {
        hpp_components_id: id,
        id_lokasi: idLokasi,
        tipe,
        porsi: Number(porsi),
        harga_jual: Number(harga),
        berlaku_mulai: mulai,
        berlaku_sampai: sampai || null,
      })
      setTipe('')
      setPorsi('')
      setHarga('')
      setSampai('')
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menambah')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="border-t bg-muted/20 px-4 py-4">
      <p className="mb-2 text-sm font-semibold text-maroon">Tambah baris harga jual</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground lg:col-span-2">
          Komponen
          <select value={id} onChange={(e) => setId(e.target.value)} aria-label="Komponen" className={inputCls}>
            <option value="">Pilih komponen…</option>
            {komponen.map((k) => (
              <option key={k.id} value={k.id}>{k.nama_komponen}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Tipe
          <input value={tipe} onChange={(e) => setTipe(e.target.value)} placeholder="mis. A" aria-label="Tipe" className={inputCls} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Porsi
          <input value={porsi} onChange={(e) => setPorsi(e.target.value)} placeholder="50" inputMode="numeric" aria-label="Porsi" className={`${inputCls} text-right tabular-nums`} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Harga jual
          <input value={harga} onChange={(e) => setHarga(e.target.value)} placeholder="25000" inputMode="numeric" aria-label="Harga jual" className={`${inputCls} text-right tabular-nums`} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Berlaku mulai
          <input type="date" value={mulai} onChange={(e) => setMulai(e.target.value)} aria-label="Berlaku mulai" className={inputCls} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Berlaku s.d.
          <input type="date" value={sampai} onChange={(e) => setSampai(e.target.value)} aria-label="Berlaku sampai" className={inputCls} />
        </label>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" disabled={busy || !id || !tipe || !porsi || !harga} onClick={simpan} className={btnMarun}>
          Tambah
        </button>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <p className="text-xs text-muted-foreground">Harga jual = total per kombinasi tipe + porsi.</p>
      </div>
    </div>
  )
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-xl font-semibold text-maroon tabular-nums">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  )
}

export default function DaftarHargaJual({
  komponen,
  rows,
  hppRows,
  tanggal,
  namaLokasi,
  idLokasi,
}: {
  komponen: HppKomponenOpt[]
  rows: GridRow[]
  hppRows: HppPriceView[]
  tanggal: string
  namaLokasi: string
  idLokasi: string
}) {
  const router = useRouter()
  const segar = () => router.refresh()
  const [filterKomponen, setFilterKomponen] = useState('')
  const [filterTipe, setFilterTipe] = useState('')
  const [riwayat, setRiwayat] = useState(false)
  const [edit, setEdit] = useState<EditState>(null)

  const namaById = useMemo(() => new Map(komponen.map((k) => [k.id, k.nama_komponen])), [komponen])
  const tipeList = useMemo(() => [...new Set(rows.map((r) => r.tipe))].sort(), [rows])

  const aktifRows = useMemo(() => {
    const m = new Map<string, GridRow>()
    for (const r of rows) {
      const k = `${r.hpp_components_id}|${r.tipe}|${r.porsi}`
      const lama = m.get(k)
      if (!lama || String(r.berlaku_mulai ?? '') >= String(lama.berlaku_mulai ?? '')) m.set(k, r)
    }
    return [...m.values()]
  }, [rows])
  const sumber = riwayat ? rows : aktifRows

  const grup = useMemo(() => {
    const perKomponen = new Map<string, GridRow[]>()
    for (const r of sumber) {
      const arr = perKomponen.get(r.hpp_components_id) ?? []
      arr.push(r)
      perKomponen.set(r.hpp_components_id, arr)
    }
    return komponen
      .filter((k) => !filterKomponen || k.id === filterKomponen)
      .map((k) => {
        const semua = perKomponen.get(k.id) ?? []
        const baris = semua
          .filter((r) => !filterTipe || r.tipe === filterTipe)
          .sort(
            (a, b) =>
              String(a.tipe).localeCompare(String(b.tipe)) ||
              a.porsi - b.porsi ||
              String(a.berlaku_mulai ?? '').localeCompare(String(b.berlaku_mulai ?? '')),
          )
        const tampil = baris.length > 0 || (semua.length === 0 && !filterTipe)
        return { k, baris, hpp: barisMasterAktif(hppRows, k.id, tanggal), tampil }
      })
      .filter((g) => g.tampil)
  }, [komponen, sumber, filterKomponen, filterTipe, hppRows, tanggal])

  const totalHarga = useMemo(() => grup.reduce((s, g) => s + g.baris.reduce((a, r) => a + r.harga_jual, 0), 0), [grup])
  const jumlahBaris = useMemo(() => grup.reduce((s, g) => s + g.baris.length, 0), [grup])
  const hppTerisi = useMemo(() => grup.filter((g) => g.hpp).length, [grup])
  const tanpaHarga = useMemo(() => grup.filter((g) => g.baris.length === 0).length, [grup])
  const komponenGrid = komponen.filter((k) => KATEGORI_GRID.has(normKategori(k.kategori)))

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Komponen" value={grup.length} sub={`dari ${komponen.length} total`} />
        <Stat label="HPP terisi" value={hppTerisi} sub={`${grup.length - hppTerisi} belum diset`} />
        <Stat label="Baris harga" value={jumlahBaris} sub={riwayat ? `riwayat, ${rows.length} total` : 'aktif'} />
        <Stat label="Tanpa harga jual" value={tanpaHarga} sub={tanpaHarga ? 'perlu ditambah' : 'lengkap'} />
      </div>

      <Card className="py-0">
        <CardHeader className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
          <div>
            <h2 className="text-lg font-semibold text-brand">Harga Jual & HPP</h2>
            <p className="text-sm text-muted-foreground">{namaLokasi} · total harga jual ditampilkan {fmtRp(totalHarga)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" checked={riwayat} onChange={(e) => setRiwayat(e.target.checked)} className="h-4 w-4 accent-brand" />
              Riwayat
            </label>
            <select value={filterKomponen} onChange={(e) => setFilterKomponen(e.target.value)} aria-label="Filter komponen" className={inputCls}>
              <option value="">Semua komponen</option>
              {komponen.map((k) => (
                <option key={k.id} value={k.id}>{k.nama_komponen}</option>
              ))}
            </select>
            <select value={filterTipe} onChange={(e) => setFilterTipe(e.target.value)} aria-label="Filter tipe" className={inputCls}>
              <option value="">Semua tipe</option>
              {tipeList.map((t) => (
                <option key={t} value={t}>Tipe {t}</option>
              ))}
            </select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px]">
              <thead>
                <tr className="border-y bg-muted/30 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                  <th className="px-4 py-3 pl-8">Tipe</th>
                  <th className="px-4 py-3 text-right">Porsi</th>
                  <th className="px-4 py-3 text-right">Harga jual</th>
                  <th className="px-4 py-3">Tanggal mulai</th>
                  <th className="px-4 py-3">Berlaku s.d.</th>
                  <th className="px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {grup.map((g) => (
                  <Fragment key={g.k.id}>
                    <BarisInduk
                      key={`hpp-${g.k.id}-${edit?.jenis === 'hpp' && edit.key === g.k.id ? 'edit' : 'lihat'}`}
                      k={g.k}
                      aktif={g.hpp}
                      idLokasi={idLokasi}
                      tanggal={tanggal}
                      mode={edit?.jenis === 'hpp' && edit.key === g.k.id}
                      onEdit={() => setEdit(edit?.jenis === 'hpp' && edit.key === g.k.id ? null : { jenis: 'hpp', key: g.k.id })}
                      onSelesai={() => { setEdit(null); segar() }}
                      anakCount={g.baris.length}
                    />
                    {g.baris.length === 0 ? (
                      <tr className="border-b last:border-0">
                        <td colSpan={6} className="px-4 py-2 pl-8 text-sm text-muted-foreground italic">
                          Belum ada baris harga jual untuk komponen ini.
                        </td>
                      </tr>
                    ) : (
                      g.baris.map((r) => {
                        const k = keyBaris(r)
                        return (
                          <BarisAnak
                            key={`baris-${k}-${edit?.jenis === 'baris' && edit.key === k ? 'edit' : 'lihat'}`}
                            r={r}
                            nama={namaById.get(r.hpp_components_id) ?? 'Komponen'}
                            idLokasi={idLokasi}
                            mode={edit?.jenis === 'baris' && edit.key === k}
                            onEdit={() => setEdit(edit?.jenis === 'baris' && edit.key === k ? null : { jenis: 'baris', key: k })}
                            onSelesai={() => { setEdit(null); segar() }}
                          />
                        )
                      })
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          {grup.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Tidak ada data yang cocok dengan filter.</p>
          )}
          <FormTambah komponen={komponenGrid} tanggal={tanggal} idLokasi={idLokasi} onDone={segar} />
          <p className="border-t px-4 py-2 text-xs text-muted-foreground">
            Baris header (latar) = HPP komponen (satu nilai per periode). Baris di bawahnya = harga jual per tipe + porsi. Kosongkan &quot;Berlaku s.d.&quot; = berlaku terus.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
