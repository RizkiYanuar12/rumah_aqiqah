'use client'

import { useEffect, useMemo, useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Check, ChevronDown, Minus, Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { fmtNum, fmtRp } from '@/lib/utils/format'
import type { HppKomposisiRow, HppPaket } from '@/lib/hpp-types'
import { normKategori } from '@/lib/hpp-types'

export type PaketOpt = {
  id: string
  nama_paket: string
  tipe: string | null
  porsi: number | null
  anak: string | null
  jenis: string | null
  harga: number
  kategori: string
  deskripsi: string | null
}

export type OlahanOpt = { 
  id_olahan: string; 
  nama_olahan: string; 
  kategori: string 
}

// Barang keluar per paket (dari menu Resep + stok lokasi). stock null = lokasi tak diketahui.
// basis: PORSI = porsi x qty pesanan, ANAK = jumlah anak, PAKET = qty pesanan.
export type BomRow = {
  sku: string
  nama: string
  basis: 'PORSI' | 'ANAK' | 'PAKET'
  satuan: string | null
  stock: number | null
}

export type BomPaket = {
  id_paket: string
  rows: BomRow[]
}

// Baris komposisi HPP untuk mode custom (harga jual + HPP satuan per komponen).
export type HppBarisCustom = {
  hpp_components_id: string
  nama_komponen: string
  qty: number
  hpp_satuan: number
  harga_satuan: number
  jenis: string
  tipe: string
}

export type InventoryHit = {
  sku: string
  nama_barang: string
  satuan: string
  stock: number
  hpp_average: number
}

export type InventoryRow = {
  sku: string
  nama_barang: string
  satuan: string
  stock: number
  qty: number
  harga: number
}

export type SummaryLine = {
  id: string
  nama: string
  qty: number
  harga: number
  satuan?: string
}

// Rute B: satu grup alternatif yang bisa dipilih saat order (HEWAN-* / NGEMIX).
export type GrupPilihan = {
  grup: string
  judul: string
  opsional: { id: string; label: string }[]
}

// Custom: satu baris komponen terpilih (harga = harga jual satuan hasil hitung server).
export type CustomLine = {
  id: string
  nama: string
  qty: number
  jenis: string
  tipe: string
  harga: number
  ok: boolean
  error?: string
}

export type CustomSection = {
  aktif: boolean
  porsi: number
  lines: CustomLine[]
  semua: { id: string; nama: string; kategori: string }[]
  // Opsi tambah bervariasi: value = `id|jenis|tipe` (atau `id` untuk komponen unit).
  varianOpsi: { kategori: string; label: string; value: string }[]
  // Varian per baris: satu order boleh punya beberapa varian komponen yang sama.
  tipeOpsi: string[]
  jenisOpsi: string[]
  tipeDefault: string
  jenisDefault: string
  hitung: (id: string, porsi: number, jenis: string, tipe: string) => { ok: boolean; harga: number; error?: string }
  onSimpan: (lines: { hpp_components_id: string; qty: number; jenis: string; tipe: string }[], porsi: number) => void
  onReset: () => void
}

type BarisVarian = { id: string; jenis: string; tipe: string }
const kunciBaris = (r: BarisVarian) => `${r.id}|${r.jenis}|${r.tipe}`
// Satu baris per (komponen, jenis, tipe) agar key render unik.
function unikBaris<T extends BarisVarian>(rows: T[]): T[] {
  return [...new Map(rows.map((r) => [kunciBaris(r), r])).values()]
}

// Label opsi pilihan dari nama komponen: "Hewan Betina C" → "Betina",
// "Nasi Box - Ngemix Ayam" → "Ayam". Fallback = nama penuh.
export function labelKomponenPilihan(nama: string, grup: string): string {
  if (grup === 'NGEMIX') {
    const m = nama.match(/Ngemix\s+(\S+)/i)
    if (m) return m[1]
  }
  const m = nama.match(/^Hewan\s+(\S+)/)
  return m ? m[1] : nama
}

function labelVarianHpp(r: { jenis: string; tipe: string }, kategori: string): string {
  const k = normKategori(kategori)
  if (k === 'HEWAN') return [r.jenis, r.tipe].filter(Boolean).join(' · ')
  if (k === 'MASAKAN') return r.tipe
  return ''
}

export const GOLD_BTN =
  'rounded-full bg-emas font-bold text-maroon hover:bg-emas-hover focus-visible:ring-emas'

export const RADIO_CARD =
  'cursor-pointer rounded-xl border px-4 py-2.5 text-[15px] has-checked:border-emas has-checked:bg-emas/10'

const ANAK_LABEL: Record<string, string> = {
  'laki-laki': 'Anak laki-laki',
  perempuan: 'Anak perempuan',
  'baby girl': 'Baby girl',
  'baby boy': 'Baby boy',
}

const JENIS_LABEL: Record<string, string> = {
  jantan: 'Kambing Jantan',
  betina: 'Kambing Betina',
}

// Urutan dalam kolom: kambing betina di atas, jantan di bawah, lalu harga.
function urutVarian(items: PaketOpt[]): PaketOpt[] {
  const rank = (j: string | null) => (j === 'betina' ? 0 : j === 'jantan' ? 1 : 2)
  return [...items].sort((a, b) => rank(a.jenis) - rank(b.jenis) || Number(a.harga) - Number(b.harga))
}

function labelAnak(a: string | null): string {
  if (!a) return ''
  return ANAK_LABEL[a] ?? a
}

function labelJenis(j: string | null): string {
  if (!j) return ''
  return JENIS_LABEL[j] ?? j
}

// Poros split kiri-kanan per grup: anak dulu (perempuan/laki-laki, baby),
// lalu jenis kambing (betina/jantan) bila tak menyebut anak.
function porosSplit(items: PaketOpt[]): { key: 'anak' | 'jenis'; kiri: string; kanan: string } | null {
  const anak = new Set(items.map((i) => i.anak).filter(Boolean) as string[])
  if (anak.has('perempuan') && anak.has('laki-laki')) return { key: 'anak', kiri: 'perempuan', kanan: 'laki-laki' }
  if (anak.has('baby girl') && anak.has('baby boy')) return { key: 'anak', kiri: 'baby girl', kanan: 'baby boy' }
  const jenis = new Set(items.map((i) => i.jenis).filter(Boolean) as string[])
  if (jenis.has('betina') && jenis.has('jantan')) return { key: 'jenis', kiri: 'betina', kanan: 'jantan' }
  return null
}

function judulPoros(key: 'anak' | 'jenis', val: string): string {
  return key === 'anak' ? labelAnak(val) || val : labelJenis(val) || val
}

function VariantCard({
  p,
  value,
  onChange,
  onCustom,
  sembunyiPoros,
  porsiCustom,
  hargaCustom,
}: {
  p: PaketOpt
  value: string
  onChange: (id: string) => void
  onCustom?: (id: string) => void
  sembunyiPoros?: Array<'anak' | 'jenis'> | 'anak' | 'jenis' | null
  porsiCustom: number | null
  hargaCustom: number | null
}) {
  const sembunyi = sembunyiPoros ? (Array.isArray(sembunyiPoros) ? sembunyiPoros : [sembunyiPoros]) : []
  const detail: string[] = []
  if (!sembunyi.includes('anak') && p.anak) detail.push(labelAnak(p.anak))
  if (!sembunyi.includes('jenis') && p.jenis) detail.push(labelJenis(p.jenis))
  if (p.tipe) detail.push(`Tipe ${p.tipe}`)
  const porsiTampil = porsiCustom != null && value === p.id ? porsiCustom : p.porsi
  if (porsiTampil) detail.push(`${porsiTampil} porsi`)
  const label = detail.join(' · ') || p.nama_paket
  const customAktif = hargaCustom != null && value === p.id
  const hargaTampil = customAktif ? hargaCustom : Number(p.harga)
  return (
    <div
      key={p.id}
      className={`${RADIO_CARD} has-focus-visible:ring-2 has-focus-visible:ring-emas flex items-center justify-between gap-2`}
    >
      <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
        <input
          type="radio"
          name="paket"
          value={p.id}
          checked={value === p.id}
          onChange={() => onChange(p.id)}
          className="mt-0.5 size-4 shrink-0 accent-brand"
        />
        <span className="min-w-0">
          <span className="block text-[15px] leading-snug font-medium">{label}</span>
          <span className="mt-0.5 block text-sm font-semibold text-brand tabular-nums">
            {fmtRp(hargaTampil)}
            {customAktif && <span className="ml-1 text-xs font-normal text-muted-foreground">custom</span>}
          </span>
        </span>
      </label>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="shrink-0 text-xs font-medium text-muted-foreground hover:text-maroon"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          onCustom?.(p.id)
        }}
        aria-label={`Custom paket ${label}`}
      >
        Custom
      </Button>
    </div>
  )
}

function QtyStepper({
  value,
  onChange,
  min = 1,
  size = 'md',
  label,
}: {
  value: number
  onChange: (n: number) => void
  min?: number
  size?: 'sm' | 'md'
  label: string
}) {
  const btn = size === 'sm' ? 'size-8' : 'size-9'
  const inp = size === 'sm' ? 'h-8 w-11' : 'h-9 w-14'
  return (
    <div className="flex items-center overflow-hidden rounded-lg border border-input bg-background focus-within:ring-2 focus-within:ring-emas">
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label={`Kurangi ${label}`}
        className={`${btn} inline-flex shrink-0 items-center justify-center text-muted-foreground hover:bg-muted focus-visible:bg-muted focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40`}
      >
        <Minus className="size-3.5" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        className={`${inp} border-x border-input bg-transparent text-center text-sm font-semibold tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
      />
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        aria-label={`Tambah ${label}`}
        className={`${btn} inline-flex shrink-0 items-center justify-center text-muted-foreground hover:bg-muted focus-visible:bg-muted focus-visible:outline-none`}
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  )
}

export function PaketSection({
  utama,
  value,
  onChange,
  resep,
  qty,
  onQty,
  hpp,
  hppSemua,
  hppCustom,
  grupPilihan,
  pilihan,
  onPilihan,
  jenisHewan,
  onJenisHewan,
  jenisHewanOptions = [],
  custom,
  error,
}: {
  utama: PaketOpt[]
  value: string
  onChange: (id: string) => void
  resep?: BomPaket[]
  qty: number
  onQty: (n: number) => void
  hpp?: HppKomposisiRow[]
  hppSemua?: HppPaket[]
  hppCustom?: HppBarisCustom[]
  grupPilihan?: GrupPilihan[]
  pilihan?: Record<string, string>
  onPilihan?: (grup: string, id: string) => void
  jenisHewan?: string
  onJenisHewan?: (jenis: string) => void
  jenisHewanOptions?: string[]
  custom?: CustomSection
  error?: string | null
}) {
  const groups = useMemo(() => {
    const map = new Map<string, PaketOpt[]>()
    for (const p of utama) {
      const list = map.get(p.nama_paket) ?? []
      list.push(p)
      map.set(p.nama_paket, list)
    }
    return [...map.entries()].map(([nama, items]) => {
      const harga = items.map((i) => Number(i.harga))
      return { nama, items, min: Math.min(...harga), max: Math.max(...harga), selected: items.some((i) => i.id === value) }
    })
  }, [utama, value])
  const selectedPaket = utama.find((p) => p.id === value)
  const labelDasar = selectedPaket
    ? [selectedPaket.nama_paket, selectedPaket.tipe && `Tipe ${selectedPaket.tipe}`, selectedPaket.anak, selectedPaket.jenis]
        .filter(Boolean)
        .join(' · ')
    : ''
  const selectedLabel = selectedPaket
    ? [selectedPaket.nama_paket, selectedPaket.tipe && `Tipe ${selectedPaket.tipe}`, selectedPaket.anak, selectedPaket.jenis, selectedPaket.porsi ? `${selectedPaket.porsi} porsi` : null]
        .filter(Boolean)
        .join(' · ')
    : ''
  const labelPaket = custom?.aktif ? labelDasar : selectedLabel
  const [terbuka, setTerbuka] = useState<Set<string>>(new Set())
  const [customOpen, setCustomOpen] = useState(false)
  const [draftPorsi, setDraftPorsi] = useState(1)
  const [draftPaketId, setDraftPaketId] = useState('')
  const [draftRows, setDraftRows] = useState<{ id: string; qty: number; jenis: string; tipe: string }[]>([])
  const [pilihBaru, setPilihBaru] = useState('')
  const [petunjukVarian, setPetunjukVarian] = useState('')

  function bukaCustom(targetId?: string) {
    if (targetId && targetId !== value) onChange(targetId)
    const idAsal = targetId ?? value
    const paketAsal = utama.find((p) => p.id === idAsal)
    setDraftPaketId(idAsal)
    const kategoriDari = (id: string) =>
      normKategori(custom?.semua.find((x) => x.id === id)?.kategori)
    if (custom?.aktif && idAsal === value) {
      const porsi = Math.max(1, custom.porsi ?? 1)
      setDraftRows(
        unikBaris(
          custom.lines.map((l) => ({
            id: l.id,
            qty: kategoriDari(l.id) === 'NASIBOX' ? porsi : l.qty,
            jenis: kategoriDari(l.id) === 'HEWAN' ? l.jenis || custom.jenisDefault : '',
            tipe: l.tipe || custom.tipeDefault,
          })),
        ),
      )
      setDraftPorsi(porsi)
    } else {
      const rows = hppSemua?.find((h) => h.id_paket === idAsal)?.rows ?? []
      const porsi = Math.max(1, paketAsal?.porsi ?? 1)
      setDraftRows(
        unikBaris(
          rows.map((r) => ({
            id: r.hpp_components_id,
            qty: kategoriDari(r.hpp_components_id) === 'NASIBOX' ? porsi : r.qty,
            // Varian asli tiap baris komposisi dipertahankan (bukan default semua).
            jenis:
              kategoriDari(r.hpp_components_id) === 'HEWAN'
                ? r.jenis || custom?.jenisDefault || ''
                : '',
            tipe: r.tipe || custom?.tipeDefault || paketAsal?.tipe || '',
          })),
        ),
      )
      setDraftPorsi(porsi)
    }
    setPilihBaru('')
    setPetunjukVarian('')
    setCustomOpen(true)
  }

  function tambahDraft(value: string) {
    if (!value) return
    const [id, jenisPilih = '', tipePilih = ''] = value.split('|')
    const k = semuaKomponen.find((x) => x.id === id)
    const kategori = normKategori(k?.kategori)
    const qty = kategori === 'NASIBOX' ? porsiDraft : 1
    // NASIBOX tidak menampilkan varian; isi default agar lookup harga tetap punya tipe.
    const jenis = jenisPilih || (kategori === 'HEWAN' ? (custom?.jenisDefault ?? '') : '')
    const tipe = tipePilih || custom?.tipeDefault || ''
    const baru = { id, qty, jenis, tipe }
    if (draftRows.some((r) => kunciBaris(r) === kunciBaris(baru))) {
      setPetunjukVarian('Varian ini sudah dipilih')
      setPilihBaru('')
      return
    }
    setPetunjukVarian('')
    // Guard di updater: dua klik cepat sebelum re-render tidak menambah baris kembar.
    setDraftRows((prev) => (prev.some((r) => kunciBaris(r) === kunciBaris(baru)) ? prev : [...prev, baru]))
    setPilihBaru('')
  }

  // Nasi box dihitung per porsi: qty baris box selalu mengikuti porsi.
  function ubahPorsi(n: number) {
    const next = Math.max(1, Math.floor(Number(n)) || 1)
    setDraftRows((prev) =>
      prev.map((r) => {
        const k = semuaKomponen.find((x) => x.id === r.id)
        return normKategori(k?.kategori) === 'NASIBOX' ? { ...r, qty: next } : r
      }),
    )
    setDraftPorsi(next)
  }

  const samaBaris = (r: { id: string; jenis: string; tipe: string }, id: string, jenis: string, tipe: string) =>
    r.id === id && r.jenis === jenis && r.tipe === tipe

  function qtyDraft(id: string, jenis: string, tipe: string, n: number) {
    const qty = Math.max(1, Math.floor(Number(n)) || 1)
    setDraftRows((prev) => prev.map((r) => (samaBaris(r, id, jenis, tipe) ? { ...r, qty } : r)))
  }

  function ubahVarian(id: string, jenis: string, tipe: string, patch: { jenis?: string; tipe?: string }) {
    const idx = draftRows.findIndex((r) => samaBaris(r, id, jenis, tipe))
    if (idx < 0) return
    const baru = { ...draftRows[idx], ...patch }
    // Tolak perubahan yang membuat dua baris identik; beri petunjuk, jangan hapus baris diam-diam.
    if (draftRows.some((r, i) => i !== idx && kunciBaris(r) === kunciBaris(baru))) {
      setPetunjukVarian('Varian ini sudah dipilih pada baris lain')
      return
    }
    setPetunjukVarian('')
    setDraftRows((prev) => {
      const target = prev.find((r) => samaBaris(r, id, jenis, tipe))
      if (!target) return prev
      const next = { ...target, ...patch }
      if (prev.some((r) => r !== target && kunciBaris(r) === kunciBaris(next))) return prev
      return prev.map((r) => (r === target ? next : r))
    })
  }

  function hapusDraft(id: string, jenis: string, tipe: string) {
    setDraftRows((prev) => prev.filter((r) => !samaBaris(r, id, jenis, tipe)))
  }

  const semuaKomponen = custom?.semua ?? []
  const porsiDraft = Math.max(1, Math.floor(draftPorsi) || 1)
  // Pertahanan terakhir: key render selalu unik walau state sempat kembar.
  const draftRowsUnik = unikBaris(draftRows)
  const draftLines = draftRowsUnik.map((r) => {
    const k = semuaKomponen.find((x) => x.id === r.id)
    const h = custom?.hitung(r.id, porsiDraft, r.jenis, r.tipe) ?? {
      ok: false,
      harga: 0,
      error: 'Harga belum tersedia',
    }
    return {
      id: r.id,
      nama: k?.nama ?? 'Komponen',
      kategori: k?.kategori ?? '',
      qty: r.qty,
      jenis: r.jenis,
      tipe: r.tipe,
      harga: h.harga,
      ok: h.ok,
      error: h.error,
    }
  })
  const draftTotal = draftLines.reduce((s, l) => s + l.harga * l.qty, 0)
  const draftValid = draftLines.length > 0 && draftLines.every((l) => l.ok)
  const varianOpsi = custom?.varianOpsi ?? []
  const kategoriVarian = [...new Set(varianOpsi.map((v) => v.kategori))]
  const draftPaket = utama.find((p) => p.id === draftPaketId)
  const draftHarga = Number(draftPaket?.harga ?? 0)
  const draftAtribut = draftPaket
    ? [draftPaket.tipe && `Tipe ${draftPaket.tipe}`, draftPaket.anak, draftPaket.jenis].filter(
        (a): a is string => Boolean(a),
      )
    : []
  const adaNasiBox = draftRowsUnik.some(
    (r) => normKategori(semuaKomponen.find((k) => k.id === r.id)?.kategori) === 'NASIBOX',
  )
  const customTotal = (custom?.lines ?? []).reduce((s, l) => s + l.harga * l.qty, 0)
  const customTanpaHewan = (custom?.lines ?? []).length > 0 && !(custom?.lines ?? []).some((l) => {
    const k = semuaKomponen.find((x) => x.id === l.id)
    return String(k?.kategori ?? '').toUpperCase().replace(/[^A-Z]/g, '') === 'HEWAN'
  })
  const qtyEfektif = Math.max(1, qty || 1)
  const hargaPaket = custom?.aktif ? customTotal : Number(selectedPaket?.harga ?? 0)
  const subtotalPaket = hargaPaket * qtyEfektif

  function toggle(nama: string) {
    setTerbuka((prev) => {
      const next = new Set(prev)
      if (next.has(nama)) next.delete(nama)
      else next.add(nama)
      return next
    })
  }

  return (
    <Card>
      <CardHeader className="text-base font-semibold text-maroon">
         <span className="text-brand"> Paket utama *</span>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="rounded-xl border bg-muted/20 p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Pilihan saat ini</p>
              <p className={`mt-0.5 truncate text-[15px] font-medium ${labelPaket ? '' : 'text-muted-foreground'}`}>
                {labelPaket || 'Belum ada paket dipilih'}
                {custom?.aktif && labelPaket && (
                  <span className="ml-1.5 text-xs font-normal text-muted-foreground">custom</span>
                )}
              </p>
              {value ? (
                <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
                  {fmtRp(hargaPaket)} × {fmtNum(qtyEfektif)}
                  <span className="font-semibold text-brand"> = {fmtRp(subtotalPaket)}</span>
                </p>
              ) : null}
            </div>
            <div className="flex flex-col items-end gap-1">
              <Label htmlFor="qty" className="text-xs font-medium text-muted-foreground">
                Jumlah paket
              </Label>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  className="size-10 rounded-full text-lg"
                  aria-label="Kurangi jumlah paket"
                  onClick={() => onQty(Math.max(1, qty - 1))}
                >
                  −
                </Button>
                <Input
                  id="qty"
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) => onQty(Math.max(1, Math.floor(Number(e.target.value)) || 1))}
                  className="h-10 w-16 px-1 text-center text-[15px] font-medium tabular-nums"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="size-10 rounded-full text-lg"
                  aria-label="Tambah jumlah paket"
                  onClick={() => onQty(qty + 1)}
                >
                  +
                </Button>
              </div>
            </div>
          </div>
        </div>
        {value && custom?.aktif && (
          <div className="overflow-hidden rounded-xl border border-emas/50 bg-emas/5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div>
                <p className="text-sm font-medium">Komposisi custom</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {custom.porsi} porsi · {custom.lines.length} komponen · {fmtRp(customTotal)} / paket
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Button type="button" variant="ghost" size="sm" onClick={custom.onReset}>
                  Reset
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => bukaCustom()}>
                  Ubah
                </Button>
              </div>
            </div>
            <div className="border-t border-emas/30 px-3 py-1.5">
              <ul className="divide-y divide-emas/20 text-sm">
                {custom.lines.map((l) => (
                  <li key={`${l.id}|${l.jenis}|${l.tipe}`} className="flex flex-wrap items-baseline gap-x-2 py-1">
                    <span className="font-medium">{l.nama}</span>
                    <span className="text-muted-foreground tabular-nums">× {fmtNum(l.qty)}</span>
                    <span className="ml-auto tabular-nums">{fmtRp(l.harga * l.qty)}</span>
                  </li>
                ))}
              </ul>
              {customTanpaHewan && (
                <p className="my-1 rounded-md bg-emas/20 px-2 py-1 text-sm text-maroon">
                  Belum ada komponen hewan di order custom ini.
                </p>
              )}
            </div>
          </div>
        )}
        {groups.map((g) => {
          const isOpen = terbuka.has(g.nama) || g.selected
          return (
            <div key={g.nama} className={`overflow-hidden rounded-xl border transition-colors ${g.selected ? 'border-emas/60' : ''}`}>
              <button
                type="button"
                onClick={() => toggle(g.nama)}
                aria-expanded={isOpen}
                className={`flex w-full items-center gap-2.5 px-3.5 py-3 text-left transition-colors hover:bg-muted/50 ${isOpen ? 'bg-muted/30' : ''}`}
              >
                <span
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${
                    g.selected ? 'border-emas bg-emas text-maroon' : 'border-input'
                  }`}
                >
                  {g.selected && <Check className="size-3.5" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-[15px] font-medium">{g.nama}</span>
                    <span className="text-xs text-muted-foreground">{g.items.length} varian</span>
                  </span>
                  {g.selected && (
                    <span className="mt-0.5 block truncate text-xs font-medium text-brand">
                      {selectedLabel}
                      {custom?.aktif ? ' · Custom' : ''}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-sm font-medium text-brand tabular-nums">
                  {custom?.aktif && g.selected ? (
                    fmtRp(customTotal)
                  ) : g.min === g.max ? (
                    fmtRp(g.min)
                  ) : (
                    <>
                      {fmtRp(g.min)}
                      <span className="text-muted-foreground"> – </span>
                      {fmtRp(g.max)}
                    </>
                  )}
                </span>
                <ChevronDown
                  className={`size-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {isOpen &&
                (() => {
                  const poros = porosSplit(g.items)
                  if (!poros) {
                    return (
                      <div className="grid gap-1.5 border-t px-3 py-2 md:grid-cols-2">
                        {urutVarian(g.items).map((p) => (
                          <VariantCard
                            key={p.id}
                            p={p}
                            value={value}
                            onChange={onChange}
                            onCustom={(id) => bukaCustom(id)}
                            sembunyiPoros={null}
                            porsiCustom={custom?.aktif ? custom.porsi : null}
                            hargaCustom={custom?.aktif ? customTotal : null}
                          />
                        ))}
                      </div>
                    )
                  }
                  const kiri = urutVarian(g.items.filter((p) => p[poros.key] === poros.kiri))
                  const kanan = urutVarian(g.items.filter((p) => p[poros.key] === poros.kanan))
                  const sisa = urutVarian(
                    g.items.filter((p) => p[poros.key] !== poros.kiri && p[poros.key] !== poros.kanan),
                  )
                  const Kolom = ({ judul, items }: { judul: string; items: PaketOpt[] }) => {
                    const subJenis =
                      poros.key === 'anak'
                        ? (['betina', 'jantan'] as const).filter((j) => items.some((p) => p.jenis === j))
                        : []
                    const adaSubJenis = subJenis.length > 1
                    const renderVarian = (p: PaketOpt, sembunyi: Array<'anak' | 'jenis'>) => (
                      <VariantCard
                        key={p.id}
                        p={p}
                        value={value}
                        onChange={onChange}
                        onCustom={(id) => bukaCustom(id)}
                        sembunyiPoros={sembunyi}
                        porsiCustom={custom?.aktif ? custom.porsi : null}
                        hargaCustom={custom?.aktif ? customTotal : null}
                      />
                    )
                    const clsJudul = /Betina/i.test(judul)
                      ? 'border-pink-300 bg-pink-50 text-pink-700'
                      : /Jantan/i.test(judul)
                        ? 'border-blue-300 bg-blue-50 text-blue-700'
                        : 'border-emas/40 bg-emas/10 text-maroon'
                    const clsSub = (j: 'betina' | 'jantan') =>
                      j === 'betina'
                        ? 'border-pink-300 bg-pink-50 text-pink-700'
                        : 'border-blue-300 bg-blue-50 text-blue-700'
                    return (
                      <div className="grid content-start gap-1.5">
                        <p>
                          <span className={`inline-flex w-fit rounded-full border px-2.5 py-0.5 text-xs font-semibold ${clsJudul}`}>
                            {judul}
                          </span>
                        </p>
                        {adaSubJenis ? (
                          <div className="grid gap-2">
                            {subJenis.map((j) => (
                              <div key={j} className="grid gap-1.5">
                                <p>
                                  <span className={`inline-flex w-fit rounded-full border px-2 py-0.5 text-[11px] font-medium ${clsSub(j)}`}>
                                    {labelJenis(j)}
                                  </span>
                                </p>
                                {items.filter((p) => p.jenis === j).map((p) => renderVarian(p, ['anak', 'jenis']))}
                              </div>
                            ))}
                            {items
                              .filter((p) => p.jenis !== 'betina' && p.jenis !== 'jantan')
                              .map((p) => renderVarian(p, ['anak']))}
                          </div>
                        ) : (
                          items.map((p) => renderVarian(p, [poros.key]))
                        )}
                      </div>
                    )
                  }
                  return (
                    <div className="border-t px-3 py-2">
                      <div className="grid gap-3 divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0 md:divide-input">
                        <div className="pb-3 md:pb-0 md:pr-3">
                          <Kolom judul={judulPoros(poros.key, poros.kiri)} items={kiri} />
                        </div>
                        <div className="pt-3 md:pt-0 md:pl-3">
                          <Kolom judul={judulPoros(poros.key, poros.kanan)} items={kanan} />
                        </div>
                      </div>
                      {sisa.length > 0 && (
                        <div className="mt-2 grid gap-1.5 border-t border-dashed pt-2 md:grid-cols-2">
                          {sisa.map((p) => (
                            <VariantCard
                              key={p.id}
                              p={p}
                              value={value}
                              onChange={onChange}
                              onCustom={(id) => bukaCustom(id)}
                              sembunyiPoros={null}
                              porsiCustom={custom?.aktif ? custom.porsi : null}
                              hargaCustom={custom?.aktif ? customTotal : null}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })()}
            </div>
          )
        })}
        {!groups.length && <p className="text-sm text-muted-foreground">Tidak ada paket aktif</p>}
        {!custom?.aktif && grupPilihan?.length ? (
          grupPilihan.map((g) => (
            <div key={g.grup} className="rounded-lg border bg-muted/30 px-3 py-2">
              <p className="text-sm font-medium">{g.judul}</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {g.opsional.map((o) => (
                  <label key={o.id} className={`${RADIO_CARD} flex items-center`}>
                    <input
                      type="radio"
                      name={`pilihan-${g.grup}`}
                      checked={(pilihan?.[g.grup] ?? '') === o.id}
                      onChange={() => onPilihan?.(g.grup, o.id)}
                      className="mr-2 accent-brand"
                    />
                    <span className="text-sm font-medium">{o.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ))
        ) : null}
        {!custom?.aktif && jenisHewanOptions.length ? (
          <div className="rounded-lg border bg-muted/30 px-3 py-2">
            <p className="text-sm font-medium">Jenis hewan</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {jenisHewanOptions.map((j) => (
                <label key={j} className={`${RADIO_CARD} flex items-center`}>
                  <input
                    type="radio"
                    name="jenis-hewan"
                    checked={(jenisHewan ?? '') === j}
                    onChange={() => onJenisHewan?.(j)}
                    className="mr-2 accent-brand"
                  />
                  <span className="text-sm font-medium">{j}</span>
                </label>
              ))}
            </div>
          </div>
        ) : null}
        {error && <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        {(() => {
          const bom = (resep ?? []).find((b) => b.id_paket === value) ?? (resep ?? []).find((b) => {
            const bp = utama.find((x) => x.id === b.id_paket)
            return Boolean(selectedPaket && bp && bp.kategori === selectedPaket.kategori)
          })
          if (!bom) return null
          const n = Math.max(1, qty || 1)
          const porsiEfektif = custom?.aktif
            ? Math.max(1, custom.porsi)
            : Math.max(1, selectedPaket?.porsi || 1)
          const baris = bom.rows.map((r) => {
            const basis = r.basis ?? 'PORSI'
            const need = basis === 'ANAK' ? null : basis === 'PAKET' ? n : porsiEfektif * n
            const kurang = need != null && r.stock != null && need > r.stock ? need - r.stock : 0
            return { ...r, need, kurang }
          })
          const jumlahKurang = baris.filter((r) => r.kurang > 0).length
          return (
            <div className="rounded-xl border bg-muted/30 px-3 py-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Barang keluar × {fmtNum(n)} paket
                </p>
                {jumlahKurang > 0 && (
                  <p className="text-xs font-semibold text-red-600">{jumlahKurang} item kurang</p>
                )}
              </div>
              {baris.length ? (
                <ul className="mt-1.5 divide-y divide-border/60 text-sm">
                  {baris.map((r) => (
                    <li key={r.sku} className="flex flex-wrap items-baseline gap-x-2 py-1">
                      <span className="font-medium">{r.nama}</span>
                      <span className="text-muted-foreground tabular-nums">
                        {r.need != null ? `× ${fmtNum(r.need)}` : '× jml. anak'}
                        {r.satuan ? ` ${r.satuan}` : ''}
                      </span>
                      <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                        stok {r.stock == null ? '—' : fmtNum(r.stock)}
                      </span>
                      {r.kurang > 0 && (
                        <span className="rounded bg-red-50 px-1.5 py-0.5 text-xs font-semibold text-red-700">
                          kurang {fmtNum(r.kurang)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 rounded-md bg-emas/15 px-2 py-1 text-sm text-maroon">
                  Paket ini belum punya resep — order akan ditolak.
                </p>
              )}
            </div>
          )
        })()}
        {custom?.aktif && (() => {
          const rows = hppCustom ?? []
          if (!rows.length) return null
          const n = Math.max(1, qty || 1)
          const totalHpp = rows.reduce((s, r) => s + r.qty * r.hpp_satuan, 0) * n
          const hargaJual = customTotal * n
          return (
            <div className="rounded-xl border bg-muted/30 px-3 py-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Komposisi HPP custom × {fmtNum(n)} paket
                </p>
                <p className="text-sm font-medium tabular-nums">
                  HPP {fmtRp(totalHpp)} · Jual {fmtRp(hargaJual)}
                </p>
              </div>
              <ul className="mt-1.5 divide-y divide-border/60 text-sm">
                {rows.map((r) => {
                  const varian = labelVarianHpp(r, semuaKomponen.find((x) => x.id === r.hpp_components_id)?.kategori ?? '')
                  return (
                    <li key={`${r.hpp_components_id}|${r.jenis}|${r.tipe}`} className="flex flex-wrap items-baseline gap-x-2 py-1">
                      <span className="font-medium">{r.nama_komponen}</span>
                      {varian && <span className="text-xs text-muted-foreground">{varian}</span>}
                      <span className="text-muted-foreground tabular-nums">× {fmtNum(r.qty)}</span>
                      <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                        jual {fmtRp(r.harga_satuan)}
                      </span>
                      <span className="font-medium tabular-nums">{fmtRp(r.hpp_satuan)}</span>
                      {!r.hpp_satuan && <span className="text-xs text-amber-700">HPP belum diset</span>}
                    </li>
                  )
                })}
              </ul>
              {totalHpp > hargaJual && (
                <p className="mt-1.5 rounded-md bg-red-50 px-2 py-1 text-sm text-red-700">
                  HPP melebihi harga jual custom.
                </p>
              )}
            </div>
          )
        })()}
        {!custom?.aktif && (() => {
          const rows = hpp ?? []
          if (!rows.length) return null
          const n = Math.max(1, qty || 1)
          const totalHpp = rows.reduce((s, r) => s + r.qty * r.hpp_satuan, 0) * n
          const hargaJual = Number(utama.find((p) => p.id === value)?.harga ?? 0) * n
          return (
            <div className="rounded-xl border bg-muted/30 px-3 py-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Komposisi HPP × {fmtNum(n)} paket
                </p>
                <p className="text-sm font-medium tabular-nums">HPP {fmtRp(totalHpp)}</p>
              </div>
              <ul className="mt-1.5 divide-y divide-border/60 text-sm">
                {rows.map((r) => {
                  const varian = labelVarianHpp(r, r.kategori)
                  return (
                    <li key={`${r.hpp_components_id}|${r.jenis}|${r.tipe}`} className="flex flex-wrap items-baseline gap-x-2 py-1">
                      <span className="font-medium">{r.nama_komponen}</span>
                      {varian && <span className="text-xs text-muted-foreground">{varian}</span>}
                      <span className="text-muted-foreground tabular-nums">× {fmtNum(r.qty)}</span>
                      <span className="ml-auto font-medium tabular-nums">{fmtRp(r.hpp_satuan)}</span>
                      {!r.hpp_satuan && <span className="text-xs text-amber-700">harga belum diset</span>}
                    </li>
                  )
                })}
              </ul>
              {totalHpp > hargaJual && (
                <p className="mt-1.5 rounded-md bg-red-50 px-2 py-1 text-sm text-red-700">
                  HPP melebihi harga jual paket.
                </p>
              )}
            </div>
          )
        })()}

        <Dialog.Root open={customOpen} onOpenChange={setCustomOpen}>
          <Dialog.Portal>
            <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
            <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl bg-background shadow-2xl">
              <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">
                    Custom paket
                  </p>
                  <Dialog.Title className="mt-1 font-heading text-xl font-bold tracking-tight text-foreground">
                    {draftPaket?.nama_paket ?? 'Paket'}
                  </Dialog.Title>
                  {draftAtribut.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {draftAtribut.map((a, i) => (
                        <span
                          key={`${i}-${a}`}
                          className="rounded-full border border-emas/50 bg-emas/10 px-2.5 py-0.5 text-xs font-medium text-maroon"
                        >
                          {a}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <Dialog.Close
                  type="button"
                  aria-label="Tutup"
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                >
                  <X className="h-4 w-4" />
                </Dialog.Close>
              </div>

              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
                <div className="flex items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-3">
                  <div>
                    <Label htmlFor="porsi-custom" className="text-sm font-medium">
                      Porsi per paket
                    </Label>
                    {adaNasiBox && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Nasi box mengikuti jumlah porsi.
                      </p>
                    )}
                  </div>
                  <QtyStepper
                    value={draftPorsi}
                    onChange={ubahPorsi}
                    label="porsi per paket"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Komponen
                    </p>
                    <p className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
                      {draftLines.length} dipilih
                    </p>
                  </div>

                  {draftLines.length > 0 ? (
                    <ul className="divide-y rounded-xl border">
                      {draftLines.map((l) => {
                        const kategori = normKategori(l.kategori)
                        // Nasi Box tidak butuh tipe: tarif dihitung per porsi dari baris paket.
                        const perluTipe = ['HEWAN', 'MASAKAN'].includes(kategori)
                        const jenisOpsi = custom?.jenisOpsi?.length ? custom.jenisOpsi : ['Betina', 'Jantan']
                        const tipeOpsi = custom?.tipeOpsi ?? []
                        return (
                        <li
                          key={`${l.id}|${l.jenis}|${l.tipe}`}
                          className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5"
                        >
                          <div className="min-w-0 flex-1 basis-32">
                            <p className="truncate text-sm font-medium">{l.nama}</p>
                            <p
                              className={`mt-0.5 text-xs tabular-nums ${l.ok ? 'text-muted-foreground' : 'text-destructive'}`}
                            >
                              {l.ok ? `Harga jual: ${fmtRp(l.harga)} / unit` : l.error}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {kategori === 'HEWAN' && (
                              <select
                                aria-label={`Jenis ${l.nama}`}
                                value={l.jenis}
                                onChange={(e) => ubahVarian(l.id, l.jenis, l.tipe, { jenis: e.target.value })}
                                className="h-8 w-24 rounded-md border border-input bg-background px-2 text-xs"
                              >
                                <option value="">Jenis…</option>
                                {jenisOpsi.map((j) => (
                                  <option key={j} value={j}>
                                    {j}
                                  </option>
                                ))}
                              </select>
                            )}
                            {perluTipe && (
                              <select
                                aria-label={`Tipe ${l.nama}`}
                                value={l.tipe}
                                onChange={(e) => ubahVarian(l.id, l.jenis, l.tipe, { tipe: e.target.value })}
                                className="h-8 w-14 rounded-md border border-input bg-background px-2 text-xs"
                              >
                                <option value="">Tipe…</option>
                                {tipeOpsi.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                                {l.tipe && !tipeOpsi.includes(l.tipe) && <option value={l.tipe}>{l.tipe}</option>}
                              </select>
                            )}
                            {kategori === 'NASIBOX' ? (
                              <span
                                aria-label={`qty ${l.nama} (mengikuti porsi)`}
                                className="inline-flex h-8 items-center rounded-lg border border-input bg-muted/40 px-3 text-sm font-semibold tabular-nums"
                              >
                                × {l.qty}
                              </span>
                            ) : (
                              <QtyStepper
                                value={l.qty}
                                onChange={(n) => qtyDraft(l.id, l.jenis, l.tipe, n)}
                                size="sm"
                                label={`qty ${l.nama}`}
                              />
                            )}
                          </div>
                          <p className="ml-auto w-24 text-right text-sm font-semibold tabular-nums">
                            {l.ok ? fmtRp(l.harga * l.qty) : '—'}
                          </p>
                          <button
                            type="button"
                            onClick={() => hapusDraft(l.id, l.jenis, l.tipe)}
                            aria-label={`Hapus ${l.nama}`}
                            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <div className="rounded-xl border border-dashed px-4 py-6 text-center">
                      <p className="text-sm font-medium">Belum ada komponen</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Tambahkan dari daftar di bawah.
                      </p>
                    </div>
                  )}

                  {varianOpsi.length > 0 ? (
                    <select
                      id="tambah-komponen"
                      aria-label="Tambah komponen"
                      value={pilihBaru}
                      onChange={(e) => tambahDraft(e.target.value)}
                      className="h-10 w-full rounded-lg border border-dashed border-input bg-transparent px-3 text-sm focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                    >
                      <option value="">+ Tambah komponen…</option>
                      {kategoriVarian.map((kat) => (
                        <optgroup key={kat} label={kat}>
                          {varianOpsi
                            .filter((v) => v.kategori === kat)
                            .map((v) => {
                              // Opsi bervariasi dibandingkan per triple; opsi polos cukup per id.
                              const dipakai = v.value.includes('|')
                                ? draftRowsUnik.some((r) => kunciBaris(r) === v.value)
                                : draftRowsUnik.some((r) => r.id === v.value)
                              return (
                                <option key={v.value} value={v.value} disabled={dipakai}>
                                  {v.label}
                                  {dipakai ? ' (dipilih)' : ''}
                                </option>
                              )
                            })}
                        </optgroup>
                      ))}
                    </select>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Semua komponen sudah dipakai.
                    </p>
                  )}
                  {petunjukVarian && (
                    <p role="status" className="text-xs text-amber-700">
                      {petunjukVarian}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 border-t border-dashed pt-3">
                  {draftHarga > 0 && (
                    <div className="flex items-baseline justify-between text-sm text-muted-foreground">
                      <span>Harga paket standar</span>
                      <span className="tabular-nums">{fmtRp(draftHarga)}</span>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-medium">Total custom</span>
                    <span className="font-heading text-lg font-semibold text-brand tabular-nums">
                      {fmtRp(draftTotal)}
                    </span>
                  </div>
                  {!draftValid && draftLines.length > 0 && (
                    <p className="mt-1 rounded-md bg-destructive/10 px-2 py-1 text-sm text-destructive">
                      Semua komponen harus punya harga jual aktif.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t px-5 py-4 sm:flex-row sm:justify-end">
                <Dialog.Close
                  type="button"
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-input bg-background px-4 text-[15px] font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                >
                  Batal
                </Dialog.Close>
                <Button
                  type="button"
                  disabled={!draftValid}
                  onClick={() => {
                    custom?.onSimpan(
                      draftRowsUnik.map((r) => ({
                        hpp_components_id: r.id,
                        qty: r.qty,
                        jenis: r.jenis,
                        tipe: r.tipe,
                      })),
                      porsiDraft,
                    )
                    setCustomOpen(false)
                  }}
                  className="h-10 rounded-lg bg-emas px-5 font-semibold text-maroon hover:bg-emas-hover focus-visible:ring-emas"
                >
                  Pakai custom
                </Button>
              </div>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </CardContent>
    </Card>
  )
}

export function OlahanSection({
  daging,
  jeroan,
  tumis,
  ayam,
  telur,
  dagingId,
  jeroanId,
  tumisId,
  ayamId,
  telurId,
  onDaging,
  onJeroan,
  onTumis,
  onAyam,
  onTelur,
  errorDaging,
  errorJeroan,
  errorTumis,
  errorAyam,
  errorTelur,
}: {
  daging: OlahanOpt[]
  jeroan: OlahanOpt[]
  tumis: OlahanOpt[]
  ayam: OlahanOpt[]
  telur: OlahanOpt[]
  dagingId: string
  jeroanId: string
  tumisId: string
  ayamId: string
  telurId: string
  onDaging: (id: string) => void
  onJeroan: (id: string) => void
  onTumis: (id: string) => void
  onAyam: (id: string) => void
  onTelur: (id: string) => void
  errorDaging?: string | null
  errorJeroan?: string | null
  errorTumis?: string | null
  errorAyam?: string | null
  errorTelur?: string | null
}) {
  return (
    <Card>
      <CardHeader className="text-base font-semibold text-maroon">
        <span className="text-brand"> Olahan *</span>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <fieldset>
          <legend className="mb-1 text-sm text-muted-foreground">Daging (pilih 1)</legend>
          <div className="grid gap-1.5">
            {daging.map((o) => (
              <label key={o.id_olahan} className={RADIO_CARD}>
                <input type="radio" name="daging" checked={dagingId === o.id_olahan}
                  onChange={() => onDaging(o.id_olahan)} className="mr-2 accent-brand" />
                {o.nama_olahan}
              </label>
            ))}
          </div>
          {errorDaging && <p className="mt-1 text-sm text-red-600">{errorDaging}</p>}
        </fieldset>
        <fieldset>
          <legend className="mb-1 text-sm text-muted-foreground">Tulang / jeroan (pilih 1)</legend>
          <div className="grid gap-1.5">
            {jeroan.map((o) => (
              <label key={o.id_olahan} className={RADIO_CARD}>
                <input type="radio" name="jeroan" checked={jeroanId === o.id_olahan}
                  onChange={() => onJeroan(o.id_olahan)} className="mr-2 accent-brand" />
                {o.nama_olahan}
              </label>
            ))}
          </div>
          {errorJeroan && <p className="mt-1 text-sm text-red-600">{errorJeroan}</p>}
        </fieldset>
        {tumis.length > 0 && (
          <fieldset>
            <legend className="mb-1 text-sm text-muted-foreground">Tumisan (pilih 1)</legend>
            <div className="grid gap-1.5">
              {tumis.map((o) => (
                <label key={o.id_olahan} className={RADIO_CARD}>
                  <input type="radio" name="tumisan" checked={tumisId === o.id_olahan}
                    onChange={() => onTumis(o.id_olahan)} className="mr-2 accent-brand" />
                  {o.nama_olahan}
                </label>
              ))}
            </div>
            {errorTumis && <p className="mt-1 text-sm text-red-600">{errorTumis}</p>}
          </fieldset>
        )}
        {ayam.length > 0 && (
          <fieldset>
            <legend className="mb-1 text-sm text-muted-foreground">Ayam (pilih 1)</legend>
            <div className="grid gap-1.5">
              {ayam.map((o) => (
                <label key={o.id_olahan} className={RADIO_CARD}>
                  <input type="radio" name="ayam" checked={ayamId === o.id_olahan}
                    onChange={() => onAyam(o.id_olahan)} className="mr-2 accent-brand" />
                  {o.nama_olahan}
                </label>
              ))}
            </div>
            {errorAyam && <p className="mt-1 text-sm text-red-600">{errorAyam}</p>}
          </fieldset>
        )}
        {telur.length > 0 && (
          <fieldset>
            <legend className="mb-1 text-sm text-muted-foreground">Telur (pilih 1)</legend>
            <div className="grid gap-1.5">
              {telur.map((o) => (
                <label key={o.id_olahan} className={RADIO_CARD}>
                  <input type="radio" name="telur" checked={telurId === o.id_olahan}
                    onChange={() => onTelur(o.id_olahan)} className="mr-2 accent-brand" />
                  {o.nama_olahan}
                </label>
              ))}
            </div>
            {errorTelur && <p className="mt-1 text-sm text-red-600">{errorTelur}</p>}
          </fieldset>
        )}
      </CardContent>
    </Card>
  )
}

export function AddonSection({
  addons,
  qty,
  onStep,
  onSet,
}: {
  addons: PaketOpt[]
  qty: Record<string, number>
  onStep: (id: string, d: number) => void
  onSet: (id: string, n: number) => void
}) {
  return (
    <Card>
      <CardHeader className="text-base font-semibold text-maroon">Add-on</CardHeader>
      <CardContent className="grid gap-2">
        {addons.map((a) => (
          <div key={a.id} className="flex items-center gap-2 text-sm">
            <div className="flex-1">
              <p className="font-medium">{a.nama_paket}</p>
              <p className="text-muted-foreground tabular-nums">{fmtRp(Number(a.harga))}</p>
            </div>
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="size-9"
              aria-label={`Kurangi ${a.nama_paket}`}
              onClick={() => onStep(a.id, -1)}
            >
              −
            </Button>
            <Input
              type="number"
              min={0}
              aria-label={`Qty ${a.nama_paket}`}
              value={qty[a.id] ?? 0}
              onChange={(e) => onSet(a.id, Math.max(0, Math.floor(Number(e.target.value)) || 0))}
              className="h-9 w-16 px-1 text-center text-sm tabular-nums"
            />
            <Button
              type="button"
              size="icon"
              variant="outline"
              className="size-9"
              aria-label={`Tambah ${a.nama_paket}`}
              onClick={() => onStep(a.id, 1)}
            >
              +
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export function InventorySection({
  rows,
  onRows,
}: {
  rows: InventoryRow[]
  onRows: (rows: InventoryRow[]) => void
}) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<InventoryHit[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const term = q.trim()
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      if (term.length < 2) {
        setHits([])
        return
      }
      try {
        const res = await fetch(`/api/inventory/search?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        })
        const json = await res.json()
        if (res.ok) setHits(json.items ?? [])
      } catch {
        // diamkan, coba lagi saat mengetik
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, term.length < 2 ? 0 : 300)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [q])

  function add(h: InventoryHit) {
    onRows([...rows, { sku: h.sku, nama_barang: h.nama_barang, satuan: h.satuan, stock: h.stock, qty: 1, harga: 0 }])
  }

  function patch(sku: string, p: Partial<InventoryRow>) {
    onRows(rows.map((r) => (r.sku === sku ? { ...r, ...p } : r)))
  }

  const visibleHits = hits.filter((h) => !rows.some((r) => r.sku === h.sku))

  return (
    <Card>
      <CardHeader className="text-base font-semibold text-maroon">Tambahan pesanan</CardHeader>
      <CardContent className="grid gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="inv-search">Cari item (min. 2 huruf)</Label>
          <Input
            id="inv-search"
            placeholder="misal nasi box…"
            value={q}
            onChange={(e) => {
              const next = e.target.value
              setQ(next)
              setLoading(next.trim().length >= 2)
            }}
            className="h-11 text-[15px]"
          />
          {loading && <p className="text-sm text-muted-foreground">Mencari…</p>}
          {!loading && q.trim().length >= 2 && !visibleHits.length && (
            <p className="text-sm text-muted-foreground">Tidak ketemu di lokasi ini</p>
          )}
          {!loading && visibleHits.map((h) => (
            <div key={h.sku} className="flex items-center gap-2 text-sm">
              <div className="flex-1">
                <p className="font-medium">{h.nama_barang}</p>
                <p className="text-muted-foreground tabular-nums">
                  {h.sku}{h.satuan ? ` · ${h.satuan}` : ''} · stok {fmtNum(h.stock)} · HPP {fmtRp(h.hpp_average)}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-9"
                disabled={h.stock <= 0}
                onClick={() => add(h)}
              >
                {h.stock > 0 ? 'Tambah' : 'Habis'}
              </Button>
            </div>
          ))}
        </div>
        {rows.map((r) => (
          <div key={r.sku} className="grid gap-2 rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <p className="text-sm font-medium">{r.nama_barang}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {r.sku}{r.satuan ? ` · ${r.satuan}` : ''} · stok {r.stock}
                </p>
              </div>
              <Button type="button" size="sm" variant="ghost" className="h-9" onClick={() => onRows(rows.filter((x) => x.sku !== r.sku))}>
                Hapus
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="grid gap-1">
                <Label>Qty</Label>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="size-9"
                    aria-label={`Kurangi ${r.nama_barang}`}
                    onClick={() => patch(r.sku, { qty: Math.max(1, r.qty - 1) })}
                  >
                    −
                  </Button>
                  <Input
                    type="number"
                    min={1}
                    max={Math.max(r.stock, 1)}
                    aria-label={`Qty ${r.nama_barang}`}
                    value={r.qty}
                    onChange={(e) => patch(r.sku, { qty: Math.min(Math.max(r.stock, 1), Math.max(1, Math.floor(Number(e.target.value)) || 1)) })}
                    className="h-9 w-16 px-1 text-center text-sm tabular-nums"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="size-9"
                    aria-label={`Tambah ${r.nama_barang}`}
                    onClick={() => patch(r.sku, { qty: Math.min(Math.max(r.stock, 1), r.qty + 1) })}
                  >
                    +
                  </Button>
                </div>
              </div>
              <div className="grid gap-1">
                <Label>Harga jual</Label>
                <Input type="number" min={0} aria-label={`Harga jual ${r.nama_barang}`} value={r.harga} className="h-10 text-sm"
                  onChange={(e) => patch(r.sku, { harga: Math.max(0, Number(e.target.value) || 0) })} />
              </div>
            </div>
          </div>
        ))}
        {!rows.length && <p className="text-sm text-muted-foreground">Belum ada item tambahan</p>}
      </CardContent>
    </Card>
  )
}

export function BayarSection({
  tipe,
  onTipe,
  diskon,
  onDiskon,
  jadwalKirim,
  onJadwalKirim,
  metode,
  onMetode,
  metodeOptions,
  tanggalTransaksi,
  onTanggalTransaksi,
  tanggalPenyembelihan,
  onTanggalPenyembelihan,
  waktuTiba,
  onWaktuTiba,
  jarakKirimHewan,
  onJarakHewan,
  ongkir,
  ongkirBelumDiset,
  onBukaOngkir,
  jarakKirimDekorasi,
  onJarakDekorasi,
  ongkirDekorasi,
  ongkirDekorasiBelumDiset,
  tampilDekorasi = false,
  errorMetode,
  errorTanggal,
  errorKirim,
  errorTiba,
  errorPenyembelihan,
  errorJarak,
  errorJarakDekorasi,
  disabled = false,
  minKirim,
  minPenyembelihan,
}: {
  tipe: 'TUNAI' | 'CICILAN'
  onTipe: (t: 'TUNAI' | 'CICILAN') => void
  diskon: number
  onDiskon: (n: number) => void
  jadwalKirim: string
  onJadwalKirim: (v: string) => void
  metode: string
  onMetode: (v: string) => void
  metodeOptions: readonly string[]
  tanggalTransaksi?: string
  onTanggalTransaksi?: (v: string) => void
  tanggalPenyembelihan: string
  onTanggalPenyembelihan: (v: string) => void
  waktuTiba: string
  onWaktuTiba: (v: string) => void
  jarakKirimHewan: string
  onJarakHewan: (v: string) => void
  ongkir: number
  ongkirBelumDiset?: boolean
  onBukaOngkir: () => void
  jarakKirimDekorasi: string
  onJarakDekorasi: (v: string) => void
  ongkirDekorasi: number
  ongkirDekorasiBelumDiset?: boolean
  tampilDekorasi?: boolean
  errorMetode?: string | null
  errorTanggal?: string | null
  errorKirim?: string | null
  errorTiba?: string | null
  errorPenyembelihan?: string | null
  errorJarak?: string | null
  errorJarakDekorasi?: string | null
  disabled?: boolean
  minKirim?: string
  minPenyembelihan?: string
}) {
  return (
    <Card>
      <CardHeader className="text-base font-semibold text-maroon">Pembayaran & jadwal</CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <div className="grid gap-1.5">
          <Label>
            <span className="text-brand"> Tipe pembayaran *</span>
          </Label>
          <div className="flex gap-2">
            {(['TUNAI', 'CICILAN'] as const).map((t) => (
              <label key={t} className={`${RADIO_CARD} flex-1 text-center capitalize`}>
                <input type="radio" name="tipe" checked={tipe === t} disabled={disabled}
                  onChange={() => onTipe(t)} className="mr-2 accent-brand" />
                {t}
              </label>
            ))}
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="diskon">Diskon (Rp)</Label>
          <Input id="diskon" type="number" min={0} value={diskon} disabled={disabled} className="h-11 text-[15px]"
            onChange={(e) => onDiskon(Math.max(0, Number(e.target.value) || 0))} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="metode">
            <span className="text-brand"> Metode pembayaran *</span>
          </Label>
          <select
            id="metode"
            required
            disabled={disabled}
            value={metode}
            onChange={(e) => onMetode(e.target.value)}
            aria-invalid={!!errorMetode}
            aria-describedby={errorMetode ? 'err-metode' : undefined}
            className="h-11 rounded-lg border border-input bg-transparent px-2 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
          >
            {metodeOptions.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          {errorMetode && <p id="err-metode" className="text-sm text-red-600">{errorMetode}</p>}
        </div>
        {onTanggalTransaksi && (
        <div className="grid gap-1.5">
          <Label htmlFor="tgl">
            <span className="text-brand"> Tanggal transaksi *</span>
          </Label>
          <Input id="tgl" type="date" required value={tanggalTransaksi ?? ''} disabled={disabled} className="h-11 text-[15px]"
            aria-invalid={!!errorTanggal}
            aria-describedby={errorTanggal ? 'err-tanggal' : undefined}
            onChange={(e) => onTanggalTransaksi(e.target.value)} />
          {errorTanggal && <p id="err-tanggal" className="text-sm text-red-600">{errorTanggal}</p>}
        </div>
        )}
        <div className="grid gap-1.5">
          <Label htmlFor="tanggal-penyembelihan">
           <span className="text-brand"> Tanggal penyembelihan * </span> 
          </Label>
          <Input id="tanggal-penyembelihan" type="date" value={tanggalPenyembelihan} min={minPenyembelihan}
            max={jadwalKirim ? jadwalKirim.slice(0, 10) : undefined}
            disabled={disabled} className="h-11 text-[15px]"
            aria-invalid={!!errorPenyembelihan}
            aria-describedby={errorPenyembelihan ? 'err-penyembelihan' : undefined}
            onChange={(e) => onTanggalPenyembelihan(e.target.value)} />
          {errorPenyembelihan && (
            <p id="err-penyembelihan" className="text-sm text-red-600">{errorPenyembelihan}</p>
          )}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="kirim">
            <span className="text-brand"> Tanggal kirim *</span>
          </Label>
          <Input id="kirim" type="date" required value={jadwalKirim}
            min={tanggalPenyembelihan && (!minKirim || tanggalPenyembelihan > minKirim) ? tanggalPenyembelihan : minKirim}
            disabled={disabled} className="h-11 text-[15px]"
            aria-invalid={!!errorKirim}
            aria-describedby={errorKirim ? 'err-kirim' : undefined}
            onChange={(e) => onJadwalKirim(e.target.value)} />
          {errorKirim && <p id="err-kirim" className="text-sm text-red-600">{errorKirim}</p>}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="tiba">
            <span className="text-brand"> Jam Sampai *</span>
          </Label>
          <Input id="tiba" type="time" required value={waktuTiba}
            disabled={disabled} className="h-11 text-[15px]"
            aria-invalid={!!errorTiba}
            aria-describedby={errorTiba ? 'err-tiba' : undefined}
            onChange={(e) => onWaktuTiba(e.target.value)} />
          <p className="text-xs text-muted-foreground">Tanggal mengikuti jadwal kirim.</p>
          {errorTiba && <p id="err-tiba" className="text-sm text-red-600">{errorTiba}</p>}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="jarak">Jarak Kirim Ke Lokasi Customer</Label>
          <Input id="jarak" type="number" min={0} step="0.1" inputMode="decimal" value={jarakKirimHewan}
            disabled={disabled} className="h-11 text-[15px]"
            aria-invalid={!!errorJarak}
            aria-describedby={errorJarak ? 'err-jarak' : undefined}
            onChange={(e) => onJarakHewan(e.target.value)} />
          {errorJarak && <p id="err-jarak" className="text-sm text-red-600">{errorJarak}</p>}
          <p className="text-xs text-muted-foreground">Gratis sampai 15 km, di atasnya dikenai tarif ongkir.</p>
          {ongkir > 0 && (
            <div className="flex items-center gap-2">
              <p className="text-sm text-muted-foreground">Ongkir: {fmtRp(ongkir)}</p>
              {!disabled && (
                <button
                  type="button"
                  onClick={onBukaOngkir}
                  className="text-sm font-medium text-brand underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                >
                  Ubah
                </button>
              )}
            </div>
          )}
          {ongkirBelumDiset && (
            <p className="text-sm text-amber-700">Harga ongkir belum diset untuk cabang ini — ongkir tidak ditambahkan.</p>
          )}
        </div>
        {tampilDekorasi && (
          <div className="grid gap-1.5">
            <Label htmlFor="jarak-dekorasi">Jarak dekorasi (km)</Label>
            <Input id="jarak-dekorasi" type="number" min={0} step="0.1" inputMode="decimal" value={jarakKirimDekorasi}
              disabled={disabled} className="h-11 text-[15px]"
              aria-invalid={!!errorJarakDekorasi}
              aria-describedby={errorJarakDekorasi ? 'err-jarak-dekorasi' : undefined}
              onChange={(e) => onJarakDekorasi(e.target.value)} />
            {errorJarakDekorasi && (
              <p id="err-jarak-dekorasi" className="text-sm text-red-600">{errorJarakDekorasi}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Gratis sampai 10 km; di atasnya dikenai tarif per km kelebihan.
            </p>
            {ongkirDekorasi > 0 && (
              <p className="text-sm text-muted-foreground">
                Ongkir dekorasi otomatis: {fmtRp(ongkirDekorasi)}
              </p>
            )}
            {ongkirDekorasiBelumDiset && (
              <p className="text-sm text-amber-700">
                Harga ongkir dekorasi belum diset untuk cabang ini — ongkir tidak ditambahkan.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function fmtWaktu(v: string): string {
  if (!v) return '—'
  const d = new Date(v)
  if (isNaN(+d)) return v
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(d)
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="shrink-0 tabular-nums">{value}</span>
    </div>
  )
}

export function OrderSummary({
  paketNama,
  pilihanLabel,
  qty,
  hargaPaket,
  dagingNama,
  jeroanNama,
  tumisNama,
  ayamNama,
  telurNama,
  addonLines,
  invLines,
  base,
  addonTotal,
  invTotal,
  ongkir,
  jarakKm,
  ongkirDekorasi,
  jarakDekorasiKm,
  diskon,
  total,
  tipe,
  metode,
  jadwalKirim,
  waktuTiba,
  error,
  saving,
  submitLabel,
  showSubmit = true,
}: {
  paketNama: string
  pilihanLabel?: string
  qty: number
  hargaPaket: number
  dagingNama?: string
  jeroanNama?: string
  tumisNama?: string
  ayamNama?: string
  telurNama?: string
  addonLines: SummaryLine[]
  invLines: SummaryLine[]
  base: number
  addonTotal: number
  invTotal: number
  ongkir?: number
  jarakKm?: number
  ongkirDekorasi?: number
  jarakDekorasiKm?: number
  diskon: number
  total: number
  tipe: string
  metode: string
  jadwalKirim: string
  waktuTiba: string
  error: string | null
  saving: boolean
  submitLabel: string
  showSubmit?: boolean
}) {
  const addonCount = addonLines.reduce((s, l) => s + l.qty, 0)
  const invCount = invLines.reduce((s, l) => s + l.qty, 0)

  return (
    <Card>
      <CardHeader className="text-base font-semibold text-maroon">Ringkasan</CardHeader>
      <CardContent className="space-y-3">
        <div className="rounded-lg border bg-muted/30 p-3">
          <p className="text-xs font-medium text-muted-foreground">Paket</p>
          <p className="mt-0.5 font-medium">{paketNama || 'Belum dipilih'}</p>
          {paketNama && (
            <p className="text-sm text-muted-foreground tabular-nums">
              {fmtNum(qty)} × {fmtRp(hargaPaket)}
            </p>
          )}
          {paketNama && pilihanLabel && <p className="mt-1 text-xs text-muted-foreground">{pilihanLabel}</p>}
        </div>

        {(dagingNama || jeroanNama || tumisNama || ayamNama || telurNama) && (
          <div className="space-y-1 border-t pt-3 text-sm">
            {dagingNama && <SummaryRow label="Daging" value={dagingNama} />}
            {jeroanNama && <SummaryRow label="Jeroan" value={jeroanNama} />}
            {tumisNama && <SummaryRow label="Tumisan" value={tumisNama} />}
            {ayamNama && <SummaryRow label="Ayam" value={ayamNama} />}
            {telurNama && <SummaryRow label="Telur" value={telurNama} />}
          </div>
        )}

        {addonLines.length > 0 && (
          <div className="space-y-1 border-t pt-3 text-sm">
            <p className="text-xs font-medium text-muted-foreground">
              Add-on ({fmtNum(addonCount)})
            </p>
            {addonLines.map((l) => (
              <div key={l.id} className="flex justify-between gap-2">
                <span className="min-w-0 truncate">
                  {l.nama} × {fmtNum(l.qty)}
                </span>
                <span className="shrink-0 tabular-nums">{fmtRp(l.harga * l.qty)}</span>
              </div>
            ))}
          </div>
        )}

        {invLines.length > 0 && (
          <div className="space-y-1 border-t pt-3 text-sm">
            <p className="text-xs font-medium text-muted-foreground">
              Tambahan ({fmtNum(invCount)})
            </p>
            {invLines.map((l) => (
              <div key={l.id} className="flex justify-between gap-2">
                <span className="min-w-0 truncate">
                  {l.nama} × {fmtNum(l.qty)}
                  {l.satuan ? ` ${l.satuan}` : ''}
                </span>
                <span className="shrink-0 tabular-nums">{fmtRp(l.harga * l.qty)}</span>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-1 border-t pt-3 text-sm">
          <SummaryRow label="Paket" value={fmtRp(base)} />
          <SummaryRow label="Add-on" value={fmtRp(addonTotal)} />
          <SummaryRow label="Tambahan" value={fmtRp(invTotal)} />
          {ongkir ? <SummaryRow label={`Ongkir (${fmtNum(jarakKm)} km)`} value={fmtRp(ongkir)} /> : null}
          {ongkirDekorasi ? (
            <SummaryRow label={`Ongkir dekorasi (${fmtNum(jarakDekorasiKm)} km)`} value={fmtRp(ongkirDekorasi)} />
          ) : null}
          {diskon > 0 && <SummaryRow label="Diskon" value={`− ${fmtRp(diskon)}`} />}
          <div className="flex items-center justify-between border-t pt-2 text-base font-semibold">
            <span>Total</span>
            <span className="text-brand tabular-nums">{fmtRp(total)}</span>
          </div>
        </div>

        <div className="space-y-0.5 border-t pt-3 text-sm">
          <p className="text-xs font-medium text-muted-foreground">Pembayaran</p>
          <p className="font-medium capitalize">
            {tipe} · {metode}
          </p>
          {(jadwalKirim || waktuTiba) && (
            <p className="text-xs text-muted-foreground">
              {jadwalKirim ? `Kirim ${fmtWaktu(jadwalKirim)}` : ''}
              {jadwalKirim && waktuTiba ? ' · ' : ''}
              {waktuTiba ? `Tiba ${fmtWaktu(waktuTiba)}` : ''}
            </p>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        {showSubmit && (
          <Button type="submit" disabled={saving} className={`${GOLD_BTN} hidden h-11 w-full text-base lg:inline-flex`}>
            {saving ? 'Menyimpan…' : submitLabel}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
