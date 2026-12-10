'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Check,
  ChevronDown,
  Loader2,
  Package,
  Plus,
  Save,
  Search,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

const baseInput =
  'h-10 w-full rounded-lg border border-input bg-background px-3 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground/70 focus-visible:border-brand/50 focus-visible:ring-2 focus-visible:ring-emas/40'
const inputCls = `${baseInput} pr-3 pl-3`
const btnMarun =
  'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-[15px] font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50'
const btnGhost =
  'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-input px-3 text-[15px] transition hover:bg-muted disabled:opacity-50'

type FieldErrors = Record<string, string>

type Baris = {
  key: number
  sku: string
  skuId: string
}

type Saran = { sku: string; nama_barang: string; stock: number }

function TextField({
  id,
  label,
  value,
  onChange,
  placeholder,
  error,
  hint,
  required,
  numeric,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  error?: string
  hint?: string
  required?: boolean
  numeric?: boolean
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="flex items-center gap-1 text-sm font-medium">
        {label}
        {required && <span className="text-brand">*</span>}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode={numeric ? 'numeric' : undefined}
        aria-invalid={!!error}
        aria-describedby={error || hint ? `${id}-help` : undefined}
        className={`${inputCls} ${error ? 'border-red-500 focus-visible:ring-red-400/40' : ''}`}
      />
      {error ? (
        <p id={`${id}-help`} className="text-sm text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-help`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
  error,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  placeholder: string
  error?: string
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          className={`${inputCls} appearance-none pr-9`}
        >
          <option value="">{placeholder}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}

function SkuBaris({
  baris,
  lokasi,
  onChange,
  onHapus,
}: {
  baris: Baris
  lokasi?: string
  onChange: (b: Baris) => void
  onHapus: () => void
}) {
  const [saran, setSaran] = useState<Saran[]>([])
  const [buka, setBuka] = useState(false)
  const [aktif, setAktif] = useState(-1)
  const [cari, setCari] = useState(false)
  const [errCari, setErrCari] = useState('')
  const [sudahCari, setSudahCari] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const seq = useRef(0)

  const onSku = (v: string) => {
    onChange({ ...baris, sku: v, skuId: '' })
    setAktif(-1)
    if (timer.current) clearTimeout(timer.current)
    const k = v.trim()
    if (k.length < 2) {
      setSaran([])
      setSudahCari(false)
      setBuka(false)
      return
    }
    setBuka(true)
    setCari(true)
    setErrCari('')
    const my = ++seq.current
    timer.current = setTimeout(async () => {
      try {
        const qLokasi = lokasi ? `&lokasi=${encodeURIComponent(lokasi)}` : ''
        const res = await fetch(
          `/api/inventory/search?q=${encodeURIComponent(k)}&limit=10${qLokasi}`,
        )
        const j = await res.json().catch(() => null)
        if (my !== seq.current) return
        if (!res.ok) throw new Error(j?.error ?? `Gagal (${res.status})`)
        setSaran(j?.items ?? [])
      } catch (e) {
        if (my !== seq.current) return
        setSaran([])
        setErrCari(e instanceof Error ? e.message : 'Gagal memuat saran')
      } finally {
        if (my === seq.current) {
          setCari(false)
          setSudahCari(true)
        }
      }
    }, 300)
  }

  const pilih = (s: Saran) => {
    onChange({ ...baris, sku: s.nama_barang, skuId: s.sku })
    setSaran([])
    setBuka(false)
    setAktif(-1)
  }

  const onTombol = (e: React.KeyboardEvent) => {
    if (!buka || !saran.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setAktif((a) => (a + 1) % saran.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setAktif((a) => (a <= 0 ? saran.length - 1 : a - 1))
    } else if (e.key === 'Enter' && aktif >= 0) {
      e.preventDefault()
      pilih(saran[aktif])
    } else if (e.key === 'Escape') {
      setBuka(false)
    }
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_2.5rem] items-start gap-2">
      <div className="relative min-w-0">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          value={baris.sku}
          onChange={(e) => onSku(e.target.value)}
          onFocus={() => saran.length && setBuka(true)}
          onBlur={() => setBuka(false)}
          onKeyDown={onTombol}
          placeholder="Ketik SKU / nama barang…"
          autoComplete="off"
          aria-label="Bahan resep"
          className={`${baseInput} pr-9 pl-9`}
        />
        {baris.skuId && (
          <Check
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-emerald-600"
          />
        )}
        {buka && (
          <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border bg-background py-1 shadow-xl">
            {cari ? (
              <li className="px-3 py-2 text-sm text-muted-foreground">Mencari…</li>
            ) : errCari ? (
              <li className="px-3 py-2 text-sm text-red-600">{errCari}</li>
            ) : saran.length ? (
              saran.map((s, i) => (
                <li key={s.sku}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      pilih(s)
                    }}
                    onMouseEnter={() => setAktif(i)}
                    className={`flex w-full items-baseline justify-between gap-3 px-3 py-2 text-left text-[15px] ${
                      i === aktif ? 'bg-brand/10' : 'hover:bg-muted'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{s.nama_barang}</span>
                      <span className="text-xs text-muted-foreground">{s.sku}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      stok {s.stock}
                    </span>
                  </button>
                </li>
              ))
            ) : (
              sudahCari && (
                <li className="px-3 py-2 text-sm text-muted-foreground">Tidak ada barang cocok</li>
              )
            )}
          </ul>
        )}
      </div>
      <button
        type="button"
        onClick={onHapus}
        aria-label="Hapus baris resep"
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-input text-muted-foreground transition hover:border-red-300 hover:bg-red-50 hover:text-red-600"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  )
}

export default function FormTambahPaket({ lokasi }: { lokasi?: string }) {
  const router = useRouter()
  const [v, setV] = useState({
    nama_paket: '',
    harga: '',
    tipe: '',
    anak: '',
    jenis: '',
    porsi: '',
    jumlah_hewan: '',
    hpp: '',
  })
  const [rows, setRows] = useState<Baris[]>([])
  const [errs, setErrs] = useState<FieldErrors>({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const seqRow = useRef(0)

  const ubah = (key: keyof typeof v, value: string) => {
    setV((s) => ({ ...s, [key]: value }))
    setErrs((s) => {
      if (!s[key]) return s
      const next = { ...s }
      delete next[key]
      return next
    })
  }

  const tambahBaris = () => {
    setRows((r) => [...r, { key: ++seqRow.current, sku: '', skuId: '' }])
  }

  const ubahBaris = (b: Baris) => setRows((r) => r.map((x) => (x.key === b.key ? b : x)))
  const hapusBaris = (key: number) => setRows((r) => r.filter((x) => x.key !== key))

  const validasi = (): FieldErrors => {
    const e: FieldErrors = {}
    if (!v.nama_paket.trim()) e.nama_paket = 'Nama paket wajib diisi'
    if (v.harga === '' || !Number.isInteger(Number(v.harga)) || Number(v.harga) < 0) {
      e.harga = 'Harga harus bilangan bulat ≥ 0'
    }
    if (v.porsi !== '' && (!Number.isInteger(Number(v.porsi)) || Number(v.porsi) < 1)) {
      e.porsi = 'Porsi harus bilangan bulat ≥ 1'
    }
    if (
      v.jumlah_hewan !== '' &&
      (!Number.isInteger(Number(v.jumlah_hewan)) || Number(v.jumlah_hewan) < 0)
    ) {
      e.jumlah_hewan = 'Jumlah hewan harus bilangan bulat ≥ 0'
    }
    if (
      v.hpp !== '' &&
      (!Number.isInteger(Number(v.hpp)) || Number(v.hpp) < 0)
    ) {
      e.hpp = 'HPP harus bilangan bulat ≥ 0'
    }
    return e
  }

  const simpan = async () => {
    const e = validasi()
    if (Object.keys(e).length) {
      setErrs(e)
      return
    }
    const resep = rows
      .map((r) => ({ sku: (r.skuId || r.sku).trim() }))
      .filter((r) => r.sku !== '')
    const skus = resep.map((r) => r.sku)
    if (new Set(skus).size !== skus.length) {
      setErr('Ada SKU resep yang duplikat')
      return
    }
    setBusy(true)
    setErr('')
    try {
      const res = await fetch('/api/resep/paket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_lokasi: lokasi,
          nama_paket: v.nama_paket.trim(),
          harga: Number(v.harga),
          tipe: v.tipe.trim(),
          anak: v.anak.trim(),
          jenis: v.jenis.trim(),
          porsi: v.porsi === '' ? null : Number(v.porsi),
          jumlah_hewan: v.jumlah_hewan === '' ? null : Number(v.jumlah_hewan),
          hpp: v.hpp === '' ? null : Number(v.hpp),
          resep,
        }),
      })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.id) throw new Error(j?.error ?? `Gagal (${res.status})`)
      router.push(`/resep/${j.id}${lokasi ? `?lokasi=${encodeURIComponent(lokasi)}` : ''}`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan paket')
      setBusy(false)
    }
  }

  return (
    <Card className="py-0 shadow-sm">
      <CardContent className="space-y-6 p-5 sm:p-6">
        <section className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
              <Package className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="text-base font-semibold">Informasi Paket</h2>
              <p className="text-sm text-muted-foreground">
                Data dasar paket yang tampil saat CSO membuat pesanan.
              </p>
            </div>
          </div>

          <TextField
            id="nama_paket"
            label="Nama paket"
            value={v.nama_paket}
            onChange={(x) => ubah('nama_paket', x)}
            placeholder="mis. Aqiqah Sultana"
            error={errs.nama_paket}
            required
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TextField
              id="harga"
              label="Harga paket (Rp)"
              value={v.harga}
              onChange={(x) => ubah('harga', x)}
              placeholder="0"
              numeric
              error={errs.harga}
              required
            />
            <TextField
              id="porsi"
              label="Porsi"
              value={v.porsi}
              onChange={(x) => ubah('porsi', x)}
              placeholder="mis. 20"
              numeric
              error={errs.porsi}
            />
            <TextField
              id="jumlah_hewan"
              label="Jumlah hewan"
              value={v.jumlah_hewan}
              onChange={(x) => ubah('jumlah_hewan', x)}
              placeholder="mis. 1"
              numeric
              error={errs.jumlah_hewan}
            />
            <TextField
              id="hpp"
              label="HPP"
              value={v.hpp}
              onChange={(x) => ubah('hpp', x)}
              placeholder="0"
              numeric
              hint="Opsional"
              error={errs.hpp}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              id="tipe"
              label="Tipe"
              value={v.tipe}
              onChange={(x) => ubah('tipe', x)}
              placeholder="mis. Reguler"
            />
            <SelectField
              id="anak"
              label="Anak"
              value={v.anak}
              onChange={(x) => ubah('anak', x)}
              placeholder="Pilih gender"
              options={[
                { value: 'laki-laki', label: 'Laki-laki' },
                { value: 'perempuan', label: 'Perempuan' },
              ]}
            />
            <SelectField
              id="jenis"
              label="Jenis Kambing"
              value={v.jenis}
              onChange={(x) => ubah('jenis', x)}
              placeholder="Pilih jenis"
              options={[
                { value: 'jantan', label: 'Jantan' },
                { value: 'betina', label: 'Betina' },
              ]}
            />
          </div>
        </section>

        <section className="space-y-4 border-t pt-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emas/15 text-[#a67c00]">
                <UtensilsCrossed className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  Resep Paket
                  {rows.length > 0 && (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                      {rows.length} bahan
                    </span>
                  )}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Pilih nama barang saja — qty keluar mengikuti pesanan (per porsi / per anak / per paket, sesuai basis item).
                </p>
              </div>
            </div>
            <button type="button" onClick={tambahBaris} className={btnGhost}>
              <Plus className="h-4 w-4" />
              Tambah bahan
            </button>
          </div>

          {rows.length ? (
            <div className="space-y-2">
              <div className="hidden grid-cols-[minmax(0,1fr)_2.5rem] gap-2 px-1 text-xs font-medium text-muted-foreground sm:grid">
                <span>Bahan / SKU</span>
                <span />
              </div>
              {rows.map((r) => (
                <SkuBaris
                  key={r.key}
                  baris={r}
                  lokasi={lokasi}
                  onChange={ubahBaris}
                  onHapus={() => hapusBaris(r.key)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed p-6 text-center">
              <UtensilsCrossed aria-hidden className="mx-auto h-6 w-6 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">Belum ada bahan</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Tambahkan sekarang, atau isi nanti lewat menu Edit resep.
              </p>
              <button
                type="button"
                onClick={tambahBaris}
                className={`${btnGhost} mt-3 h-9`}
              >
                <Plus className="h-4 w-4" />
                Tambah bahan pertama
              </button>
            </div>
          )}
        </section>

        {err && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {err}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Paket baru otomatis aktif dan langsung tampil di daftar resep.
          </p>
          <div className="flex gap-2">
            <Link
              href={`/resep${lokasi ? `?lokasi=${encodeURIComponent(lokasi)}` : ''}`}
              className={btnGhost}
            >
              Batal
            </Link>
            <button type="button" disabled={busy} onClick={simpan} className={btnMarun}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {busy ? 'Menyimpan…' : 'Simpan Paket & Resep'}
            </button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
