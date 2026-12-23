'use client'

import { Fragment, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Archive,
  Beef,
  Boxes,
  Camera,
  ChevronDown,
  CircleCheck,
  Download,
  HeartPulse,
  Layers,
  Pencil,
  Plus,
  Search,
  Sparkles,
  TriangleAlert,
  Trash2,
  Utensils,
  Van,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { fmtRp } from '@/lib/utils/format'
import { kategoriBisnisKomponen, kategoriHargaPerUnit, type HppKomponenOpt, type HppPriceView, type KategoriKomponen } from '@/lib/hpp-types'
import {
  barisMasterAktif,
  barisMasterBerikut,
  buatCsvHargaJual,
  komponenTanpaHarga,
  kunciHppVarian,
  normKategori,
  type GridRow,
} from './_components/logic'
import { Badge, Stat, btnGhost, btnIkon, btnMarun, btnTautan, inputCls } from './_components/ui'
import FormTambah from './_components/form-tambah'
import ModalEditUnit from './_components/modal-edit-unit'
import ModalEditVarian from './_components/modal-edit-varian'
import RincianHarga from './_components/rincian-harga'

type Tone = 'gray' | 'pink' | 'amber' | 'hijau' | 'orange' | 'blue' | 'violet' | 'indigo' | 'cyan'
// Warna badge = presentasi murni; kategori baru otomatis jatuh ke 'gray'.
const TONE_BY_KODE: Record<string, Tone> = {
  HEWAN: 'pink',
  MASAKAN: 'orange',
  NASIBOX: 'blue',
  DEKORASI: 'violet',
  FOTOGRAFER: 'indigo',
  ONGKIR: 'cyan',
  BIDAN: 'hijau',
}

function badgeKategori(kategori: string, nama: string): { label: string; tone: Tone } {
  const bisnis = kategoriBisnisKomponen(kategori, nama)
  return {
    label: normKategori(kategori) === 'LAINNYA' && bisnis !== 'LAINNYA' ? bisnis : kategori,
    tone: TONE_BY_KODE[bisnis] ?? 'gray',
  }
}

// Presentasi header grup: band tipis + ikon kategori (fallback Boxes).
const BAND_BY_TONE: Record<Tone, string> = {
  gray: 'bg-muted/40',
  pink: 'bg-brand/5',
  amber: 'bg-emas/10',
  hijau: 'bg-emerald-50',
  orange: 'bg-orange-50',
  blue: 'bg-blue-50',
  violet: 'bg-violet-50',
  indigo: 'bg-indigo-50',
  cyan: 'bg-cyan-50',
}
const TEKS_BY_TONE: Record<Tone, string> = {
  gray: 'text-muted-foreground',
  pink: 'text-brand',
  amber: 'text-[#8a6700]',
  hijau: 'text-emerald-700',
  orange: 'text-orange-700',
  blue: 'text-blue-700',
  violet: 'text-violet-700',
  indigo: 'text-indigo-700',
  cyan: 'text-cyan-700',
}
const IKON_KATEGORI: Record<string, typeof Boxes> = {
  HEWAN: Beef,
  MASAKAN: Utensils,
  ONGKIR: Van,
  FOTOGRAFER: Camera,
  BIDAN: HeartPulse,
  DEKORASI: Sparkles,
}
const ikonKategori = (label: string) => IKON_KATEGORI[label] ?? Boxes

export default function DaftarHargaJual({
  komponen,
  rows,
  hppRows,
  kategoriLookup,
  tanggal,
  idLokasi,
  namaLokasi,
  privilegePoOptions,
}: {
  komponen: HppKomponenOpt[]
  rows: GridRow[]
  hppRows: HppPriceView[]
  kategoriLookup: KategoriKomponen[]
  tanggal: string
  idLokasi: string
  namaLokasi: string
  privilegePoOptions: string[]
}) {
  const router = useRouter()
  const segar = () => router.refresh()
  const arsipkanKomponen = async (id: string, nama: string) => {
    const yakin = window.confirm(
      `Arsipkan komponen "${nama}"? Tidak tampil di katalog, tetapi data tetap tersimpan.`,
    )
    if (!yakin) return
    try {
      const response = await fetch('/api/hpp/komponen', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, arsipkan: true }),
      })
      const hasil = await response.json().catch(() => null)
      if (!response.ok) {
        window.alert(hasil?.error ?? 'Gagal mengarsipkan komponen')
        return
      }
      segar()
    } catch {
      window.alert('Gagal mengarsipkan komponen. Periksa koneksi lalu coba lagi.')
    }
  }
  const hapusKomponen = async (id: string, nama: string) => {
    const yakin = window.confirm(
      `Hapus permanen komponen "${nama}" beserta riwayat HPP & harga jualnya? Tidak bisa dipulihkan.`,
    )
    if (!yakin) return
    try {
      const response = await fetch('/api/hpp/komponen', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      const hasil = await response.json().catch(() => null)
      if (!response.ok) {
        window.alert(hasil?.error ?? 'Gagal menghapus komponen')
        return
      }
      segar()
    } catch {
      window.alert('Gagal menghapus komponen. Periksa koneksi lalu coba lagi.')
    }
  }
  const [filterKategori, setFilterKategori] = useState('')
  const [filterTipe, setFilterTipe] = useState('')
  const [riwayat, setRiwayat] = useState(false)
  const [editHppId, setEditHppId] = useState<string | null>(null)
  const [editVarianId, setEditVarianId] = useState<string | null>(null)
  const [cari, setCari] = useState('')
  const [tanpaHarga, setTanpaHarga] = useState(false)
  const [tambahUntuk, setTambahUntuk] = useState<string | null>(null)
  const [buka, setBuka] = useState<Set<string>>(() => new Set())

  const hppByVarian = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of hppRows) {
      if ((r.berlaku_mulai && r.berlaku_mulai > tanggal) || (r.berlaku_sampai && r.berlaku_sampai < tanggal)) continue
      m.set(kunciHppVarian(r.hpp_components_id, String(r.jenis ?? ''), String(r.tipe ?? '')), Number(r.hpp_satuan) || 0)
    }
    return m
  }, [hppRows, tanggal])
  const tipeList = useMemo(() => [...new Set(rows.map((r) => r.tipe))].sort(), [rows])
  const kategoriList = useMemo(
    () => [...new Map(komponen.map((k) => [normKategori(k.kategori), k.kategori])).entries()].sort(),
    [komponen],
  )

  const aktifRows = useMemo(() => {
    const m = new Map<string, GridRow>()
    for (const r of rows) {
      if ((r.berlaku_mulai && r.berlaku_mulai > tanggal) || (r.berlaku_sampai && r.berlaku_sampai < tanggal)) continue
      const k = `${r.hpp_components_id}|${String(r.jenis ?? '')}|${r.tipe}|${r.porsi}`
      const lama = m.get(k)
      if (!lama || String(r.berlaku_mulai ?? '') >= String(lama.berlaku_mulai ?? '')) m.set(k, r)
    }
    return [...m.values()]
  }, [rows, tanggal])
  const sumber = riwayat ? rows : aktifRows

  const grupSemua = useMemo(() => {
    const perKomponen = new Map<string, GridRow[]>()
    for (const r of sumber) {
      const arr = perKomponen.get(r.hpp_components_id) ?? []
      arr.push(r)
      perKomponen.set(r.hpp_components_id, arr)
    }
    return komponen
      .filter((k) => !filterKategori || normKategori(k.kategori) === filterKategori)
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
        const hppAktif = barisMasterAktif(hppRows, k.id, tanggal)
        const hppBerikut = barisMasterBerikut(hppRows, k.id, tanggal)
        return { k, baris, hpp: hppAktif ?? hppBerikut, hppAktif, hppBerikut, tampil }
      })
      .filter((g) => g.tampil)
  }, [komponen, sumber, filterKategori, filterTipe, hppRows, tanggal])

  const cariNorm = cari.trim().toLowerCase()
  const grup = useMemo(
    () =>
      grupSemua.filter((g) => {
        if (tanpaHarga && !komponenTanpaHarga(g)) return false
        if (!cariNorm) return true
        if (`${g.k.nama_komponen} ${g.k.kategori}`.toLowerCase().includes(cariNorm)) return true
        return g.baris.some(
          (r) => r.tipe.toLowerCase().includes(cariNorm) || String(r.porsi).includes(cariNorm),
        )
      }),
    [grupSemua, tanpaHarga, cariNorm],
  )
  const grupKategori = useMemo(() => {
    const hasil = new Map<string, { tone: ReturnType<typeof badgeKategori>['tone']; rows: typeof grup }>()
    for (const g of grup) {
      const kategori = badgeKategori(g.k.kategori, g.k.nama_komponen)
      const lama = hasil.get(kategori.label)
      if (lama) lama.rows.push(g)
      else hasil.set(kategori.label, { tone: kategori.tone, rows: [g] })
    }
    return [...hasil.entries()].sort(([a], [b]) => a.localeCompare(b, 'id'))
  }, [grup])
  const totalHarga = useMemo(
    () => grup.reduce((s, g) => s + g.baris.reduce((a, r) => a + r.harga_jual, 0), 0),
    [grup],
  )
  const jumlahBaris = useMemo(() => grup.reduce((s, g) => s + g.baris.length, 0), [grup])
  const tanpaTanggal = useMemo(
    () => grup.reduce((s, g) => s + g.baris.filter((r) => !r.berlaku_sampai).length, 0),
    [grup],
  )
  const hppTerisi = useMemo(() => grupSemua.filter((g) => g.hpp).length, [grupSemua])
  const tanpaHargaCount = useMemo(() => grupSemua.filter(komponenTanpaHarga).length, [grupSemua])
  const namaTanpaHarga = useMemo(
    () => grupSemua.find(komponenTanpaHarga)?.k.nama_komponen ?? '',
    [grupSemua],
  )
  const tambah = (id: string) => setTambahUntuk(id)

  const bukaSemua = () => {
    setBuka(new Set(grup.map((g) => g.k.id)))
  }
  const tutupSemua = () => {
    setBuka(new Set())
  }
  const toggleBuka = (id: string) =>
    setBuka((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const ekspor = () => {
    const csv = buatCsvHargaJual(grup, hppByVarian)
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'harga-jual-komponen.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-brand">Harga Jual &amp; HPP</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Total harga jual ditampilkan:{' '}
            <span className="font-semibold text-maroon tabular-nums">{fmtRp(totalHarga)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={ekspor} className={btnGhost}>
            <Download className="mr-1.5 h-4 w-4" />
            Unduh Excel
          </button>
          <button
            type="button"
            onClick={() => tambah('')}
            title="Tambah baris harga jual komponen"
            className={btnMarun}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Tambah Komponen
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total komponen" value={grupSemua.length} sub={`dari ${komponen.length} master aktif`} icon={Boxes} />
        <Stat label="HPP terisi" value={hppTerisi} sub={`${grupSemua.length - hppTerisi} belum diset`} icon={CircleCheck} tone="hijau" />
        <Stat label="Baris harga aktif" value={jumlahBaris} sub={`${tanpaTanggal} tanpa tanggal expired`} icon={Layers} tone="hijau" />
        <button
          type="button"
          onClick={() => setTanpaHarga((v) => !v)}
          aria-pressed={tanpaHarga}
          className={`rounded-xl text-left focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none ${tanpaHarga ? 'ring-2 ring-emas' : ''}`}
        >
          <Stat
            label="Perlu tindakan"
            value={tanpaHargaCount}
            sub={tanpaHargaCount ? `${namaTanpaHarga} belum ada harga` : 'semua komponen berharga'}
            icon={TriangleAlert}
            tone="amber"
          />
        </button>
      </div>

      <Card className="py-0">
        <CardContent className="p-0">
          <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
            <div className="relative">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari nama komponen atau porsi…"
                aria-label="Cari nama komponen atau porsi"
                className={`${inputCls} w-64 pl-9`}
              />
            </div>
            <select value={filterKategori} onChange={(e) => setFilterKategori(e.target.value)} aria-label="Filter kategori" className={inputCls}>
              <option value="">Semua Kategori ({komponen.length})</option>
              {kategoriList.map(([kode, nama]) => (
                <option key={kode} value={kode}>{nama}</option>
              ))}
            </select>
            <select value={filterTipe} onChange={(e) => setFilterTipe(e.target.value)} aria-label="Filter tipe porsi" className={inputCls}>
              <option value="">Semua Tipe Porsi</option>
              {tipeList.map((t) => (
                <option key={t} value={t}>Tipe {t}</option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 rounded-lg border border-input px-2.5 py-1.5 text-xs text-muted-foreground">
              <input type="checkbox" checked={riwayat} onChange={(e) => setRiwayat(e.target.checked)} className="h-3.5 w-3.5 accent-brand" />
              Riwayat Kedaluwarsa
            </label>
            <button
              type="button"
              onClick={() => setTanpaHarga((v) => !v)}
              aria-pressed={tanpaHarga}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                tanpaHarga ? 'border-emas bg-emas/15 text-[#8a6700]' : 'border-emas/50 bg-emas/5 text-[#8a6700] hover:bg-emas/10'
              }`}
            >
              <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
              {tanpaHargaCount} Belum Ada Harga Jual
            </button>
            <div className="ml-auto flex items-center gap-2">
              <button type="button" onClick={bukaSemua} className={btnTautan}>Buka Semua</button>
              <span aria-hidden className="text-muted-foreground">·</span>
              <button type="button" onClick={tutupSemua} className={btnTautan}>Tutup Semua</button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead>
                <tr className="bg-muted/30 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                  <th className="px-4 py-3">Komponen &amp; kategori</th>
                  <th className="px-4 py-3">HPP aktif cabang</th>
                  <th className="px-4 py-3">Masa berlaku HPP</th>
                  <th className="px-4 py-3">Varian porsi</th>
                  <th className="px-4 py-3">Harga jual</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {grupKategori.map(([namaKategori, bagian]) => (
                  <Fragment key={`kategori:${namaKategori}`}>
                    <tr className={`border-b ${BAND_BY_TONE[bagian.tone]}`}>
                      <th colSpan={6} className="px-4 py-2 text-left">
                        {(() => {
                          const Ikon = ikonKategori(namaKategori)
                          return (
                            <span className="flex items-center gap-2">
                              <span
                                aria-hidden
                                className={`grid h-6 w-6 place-items-center rounded-full bg-white/70 ${TEKS_BY_TONE[bagian.tone]}`}
                              >
                                <Ikon className="h-3.5 w-3.5" />
                              </span>
                              <span className="text-xs font-bold tracking-wide text-foreground uppercase">
                                {namaKategori}
                              </span>
                              <span className="text-[11px] font-semibold text-muted-foreground">
                                {bagian.rows.length} Komponen
                              </span>
                            </span>
                          )
                        })()}
                      </th>
                    </tr>
                    {bagian.rows.map((g) => {
                  const terbuka = buka.has(g.k.id)
                  const unit = kategoriHargaPerUnit(g.k.kategori)
      const kategori = badgeKategori(g.k.kategori, g.k.nama_komponen)
                  const tanpa = komponenTanpaHarga(g)
                  const harga = g.baris.map((r) => r.harga_jual)
                  const min = harga.length ? Math.min(...harga) : null
                  const max = harga.length ? Math.max(...harga) : null
                  const hppNilai = g.baris
                    .map((r) => hppByVarian.get(kunciHppVarian(g.k.id, String(r.jenis ?? ''), String(r.tipe ?? ''))) ?? 0)
                    .filter((v) => v > 0)
                  const hppMin = hppNilai.length ? Math.min(...hppNilai) : null
                  const hppMax = hppNilai.length ? Math.max(...hppNilai) : null
                  return (
                    <Fragment key={g.k.id}>
                      <tr className={`border-b ${terbuka ? 'bg-muted/10' : 'hover:bg-muted/20'}`}>
                        <td className="px-4 py-3">
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() => toggleBuka(g.k.id)}
                              aria-expanded={terbuka}
                              aria-label={`${terbuka ? 'Tutup' : 'Buka'} detail ${g.k.nama_komponen}`}
                              className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-input hover:bg-muted"
                            >
                              <ChevronDown className={`h-4 w-4 transition-transform ${terbuka ? 'rotate-180' : ''}`} />
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => toggleBuka(g.k.id)}
                                aria-expanded={terbuka}
                                className="text-left font-semibold text-maroon hover:underline"
                              >
                                {g.k.nama_komponen}
                              </button>
                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                <Badge tone={kategori.tone}>{kategori.label}</Badge>
                                {tanpa && <Badge tone="amber">Belum ada harga</Badge>}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold tabular-nums">
                            {unit
                              ? g.hpp
                                ? fmtRp(g.hpp.hpp_satuan)
                                : <span className="italic text-muted-foreground">belum diset</span>
                              : hppMin != null && hppMax != null
                                ? hppMin === hppMax
                                  ? fmtRp(hppMin)
                                  : `${fmtRp(hppMin)} – ${fmtRp(hppMax)}`
                                : <span className="italic text-muted-foreground">belum diset</span>}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">Modal / HPP</p>
                          {unit && !g.hppAktif && g.hppBerikut && (
                            <p className="mt-1 text-xs font-medium text-amber-700">
                              Belum berlaku (mulai {g.hppBerikut.berlaku_mulai})
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">
                          {g.hpp?.berlaku_mulai ? (
                            <>
                              <span>Berlaku d. {g.hpp.berlaku_mulai}</span>
                              <span className="mt-0.5 flex items-center gap-1.5 text-xs">
                                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                {g.hpp.berlaku_sampai ? `s.d. ${g.hpp.berlaku_sampai}` : '(permanen)'}
                              </span>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                              unit
                                ? g.hppAktif
                                  ? 'border-emerald-300 text-emerald-700'
                                  : g.hppBerikut
                                    ? 'border-amber-300 text-amber-700'
                                    : 'border-input text-muted-foreground'
                                : g.baris.length
                                  ? 'border-emerald-300 text-emerald-700'
                                  : 'border-amber-300 text-amber-700'
                            }`}
                          >
                            {unit
                              ? g.hppAktif
                                ? 'Tarif flat / unit'
                                : g.hppBerikut
                                  ? 'Belum berlaku'
                                  : 'Belum diset'
                              : g.baris.length
                                ? `${[
                                    ...new Set(g.baris.map((r) => String(r.jenis ?? '').trim()).filter(Boolean)),
                                  ].join('/')} ${g.baris.length} Tipe · ${g.baris[0].tipe} - ${g.baris[g.baris.length - 1].tipe}`
                                : '0 Varian (Porsi Diset)'}
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <p className="font-semibold">
                            {unit
                              ? g.hpp?.harga_jual != null
                                ? fmtRp(g.hpp.harga_jual)
                                : <span className="italic text-muted-foreground">Belum diset</span>
                              : min != null && max != null
                                ? min === max
                                  ? fmtRp(min)
                                  : `${fmtRp(min)} - ${fmtRp(max)}`
                                : <span className="italic text-muted-foreground">Belum ditentukan</span>}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">Harga Jual</p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                unit ? setEditHppId(g.k.id) : setEditVarianId(g.k.id)
                              }
                              className={`${btnMarun} h-8 px-3 text-xs`}
                              aria-label={`Ubah HPP dan harga ${g.k.nama_komponen}`}
                            >
                              <Pencil className="mr-1.5 h-3.5 w-3.5" />
                              Ubah Harga
                            </button>
                            <button
                              type="button"
                              onClick={() => void arsipkanKomponen(g.k.id, g.k.nama_komponen)}
                              title="Arsipkan: tidak tampil di katalog, data tetap tersimpan"
                              className={`${btnIkon} text-muted-foreground hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700`}
                              aria-label={`Arsipkan ${g.k.nama_komponen}`}
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void hapusKomponen(g.k.id, g.k.nama_komponen)}
                              title="Hapus permanen: ditolak bila komponen dipakai resep atau order"
                              className={`${btnIkon} text-muted-foreground hover:border-red-300 hover:bg-red-50 hover:text-red-700`}
                              aria-label={`Hapus ${g.k.nama_komponen}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {terbuka && (
                        <tr className="border-b bg-muted/10">
                          <td colSpan={6}>
                            <RincianHarga
                              komponen={g.k}
                              hpp={g.hpp}
                              baris={g.baris}
                              hppByVarian={hppByVarian}
                              tanggal={tanggal}
                              unit={unit}
                              tanpaHarga={tanpa}
                              belumBerlaku={!g.hppAktif && !!g.hppBerikut}
                              onTambah={tambah}
                              onEditUnit={setEditHppId}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                    })}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          {grup.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Tidak ada data yang cocok dengan filter.</p>
          )}
        </CardContent>
      </Card>

      {tambahUntuk !== null && (
        <FormTambah
          key={tambahUntuk || 'baru'}
          komponen={komponen}
          kategoriOptions={kategoriLookup}
          tanggal={tanggal}
          idLokasi={idLokasi}
          initialId={tambahUntuk || undefined}
          privilegePoOptions={privilegePoOptions}
          onClose={() => setTambahUntuk(null)}
          onDone={() => { setTambahUntuk(null); segar() }}
        />
      )}

      {editHppId &&
        (() => {
          const g = grupSemua.find((x) => x.k.id === editHppId)
          if (!g) return null
          return (
            <ModalEditUnit
              k={g.k}
              hpp={g.hpp}
              idLokasi={idLokasi}
              namaLokasi={namaLokasi}
              tanggal={tanggal}
              onClose={() => setEditHppId(null)}
              onSaved={() => { setEditHppId(null); segar() }}
            />
          )
        })()}

      {editVarianId &&
        (() => {
          const g = grupSemua.find((x) => x.k.id === editVarianId)
          if (!g) return null
          return (
            <ModalEditVarian
              k={g.k}
              baris={g.baris}
              hppRows={hppRows.filter((h) => h.hpp_components_id === g.k.id)}
              idLokasi={idLokasi}
              namaLokasi={namaLokasi}
              tanggal={tanggal}
              onClose={() => setEditVarianId(null)}
              onSaved={() => { setEditVarianId(null); segar() }}
              onPartialSaved={segar}
            />
          )
        })()}
    </div>
  )
}
