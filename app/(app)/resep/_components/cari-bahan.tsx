'use client'

import { useRef, useState } from 'react'

export type BahanHit = {
  sku: string
  nama_barang: string
  satuan?: string
  basis?: string
  stock: number
}

const inputCls =
  'h-9 rounded-lg border border-input bg-transparent px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none'
const btnMarun =
  'inline-flex h-9 items-center rounded-lg bg-brand px-3 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50'

export default function CariBahan({
  onTambah,
  label = 'Tambah',
  lokasi,
}: {
  onTambah: (sku: string, hit: BahanHit | null) => Promise<void> | void
  label?: string
  lokasi?: string
}) {
  const [sku, setSku] = useState('')
  const [hit, setHit] = useState<BahanHit | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [saran, setSaran] = useState<BahanHit[]>([])
  const [buka, setBuka] = useState(false)
  const [aktif, setAktif] = useState(-1)
  const [sudahCari, setSudahCari] = useState(false)
  const [cari, setCari] = useState(false)
  const [errCari, setErrCari] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const seq = useRef(0)

  const onSku = (v: string) => {
    setSku(v)
    setHit(null)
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

  const pilih = (s: BahanHit) => {
    setSku(s.nama_barang)
    setHit(s)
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

  const simpan = async () => {
    setBusy(true)
    setErr('')
    try {
      await onTambah((hit?.sku ?? sku).trim(), hit)
      setSku('')
      setHit(null)
      setSaran([])
      setBuka(false)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menambah')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-start gap-2">
      <div className="min-w-52 flex-1">
        <input
          value={sku}
          onChange={(e) => onSku(e.target.value)}
          onFocus={() => saran.length && setBuka(true)}
          onBlur={() => setBuka(false)}
          onKeyDown={onTombol}
          placeholder="Ketik SKU / nama barang…"
          autoComplete="off"
          className={`${inputCls} w-full`}
        />
        {hit ? <p className="mt-1 text-xs text-muted-foreground">SKU: {hit.sku}</p> : null}
        {buka && (
          <ul className="mt-1 max-h-60 w-full overflow-auto rounded-lg border bg-background py-1 shadow-lg">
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
                    <span>
                      <span className="font-semibold">{s.nama_barang}</span>
                      <span className="ml-2 text-muted-foreground">{s.sku}</span>
                    </span>
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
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
      <button type="button" disabled={busy} onClick={simpan} className={`${btnMarun} shrink-0`}>
        {label}
      </button>
      {err && <span className="basis-full text-sm text-red-600">{err}</span>}
    </div>
  )
}
