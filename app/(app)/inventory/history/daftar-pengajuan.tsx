'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { fmtDate, fmtNum } from '@/lib/utils/format'
import { useNotifikasi } from '@/app/(app)/notifikasi-provider'

export type PengajuanRow = {
  batch_id: string
  batch_date: string
  id_lokasi: string
  nama_lokasi: string
  status: string
  created_at: string
  sku: string
  qty: number
  nama_barang: string | null
  alasan_tolak: string | null
  ditolak_oleh: string | null
  ditolak_at: string | null
  nama_penolak: string | null
}

const PENGAJUAN_STATUS = ['DIAJUKAN', 'DISETUJUI', 'DIKIRIM', 'DITERIMA', 'DITOLAK', 'DIBATALKAN'] as const

const PILL: Record<string, string> = {
  DIAJUKAN: 'border-emas/70 bg-emas/15 text-maroon',
  DISETUJUI: 'border-green-300 bg-green-50 text-green-700',
  DIKIRIM: 'border-[#133fed]/70 bg-[#133fed]/15 text-[#133fed]',
  DITERIMA: 'border-teal-300 bg-teal-50 text-teal-700',
  DITOLAK: 'border-red-300 bg-red-50 text-red-700'
}

export default function DaftarPengajuan({
  initialRows,
  mode,
  namaLokasi,
  stokPusat,
  initialBatch = null,
}: {
  initialRows: PengajuanRow[]
  mode: 'cabang' | 'pusat'
  namaLokasi: string
  stokPusat: Record<string, number>
  initialBatch?: string | null
}) {
  const router = useRouter()
  const [prevInitial, setPrevInitial] = useState(initialRows)
  const [rows, setRows] = useState(initialRows)
  const statusNorm = (s: string | null | undefined) => String(s ?? '').trim().toUpperCase()
  const nDiajukan = rows.filter((r) => statusNorm(r.status) === 'DIAJUKAN').length
  if (prevInitial !== initialRows) {
    setPrevInitial(initialRows)
    setRows(initialRows)
  }
  const [filter, setFilter] = useState(mode === 'pusat' && !initialBatch ? 'DIAJUKAN' : 'semua')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [putusanBatch, setPutusanBatch] = useState<string | null>(null)
  const [keputusanMap, setKeputusanMap] = useState<Record<string, 'setuju' | 'tolak'>>({})
  const [alasanMap, setAlasanMap] = useState<Record<string, string>>({})
  // Banner pengajuan baru: muncul lagi hanya jika jumlah menunggu naik lagi.
  const { pendingCount } = useNotifikasi()
  const [bannerDismissed, setBannerDismissed] = useState(0)
  const adaBaru = mode === 'pusat' && pendingCount > bannerDismissed
  const tampil = useMemo(
    () =>
      (filter === 'semua' ? rows : rows.filter((r) => statusNorm(r.status) === filter)).filter(
        (r) => !initialBatch || r.batch_id === initialBatch,
      ),
    [rows, filter, initialBatch],
  )

  async function batalkan(batchId: string, sku: string) {
    setBusy(`${batchId}:${sku}`)
    setError(null)
    try {
      const res = await fetch(`/api/pengajuan?batch_id=${encodeURIComponent(batchId)}&sku=${encodeURIComponent(sku)}`, {
        method: 'DELETE',
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        setError(json?.error ?? 'Gagal menghapus pengajuan')
        return
      }
      setRows((prev) => prev.filter((r) => r.batch_id !== batchId || r.sku !== sku))
      router.refresh()
    } finally {
      setBusy(null)
    }
  }

  async function simpanKeputusan(batchId: string, items: PengajuanRow[]) {
    const keputusan = items.map((r) => ({
      sku: r.sku,
      aksi: keputusanMap[r.sku],
      alasan: keputusanMap[r.sku] === 'tolak' ? (alasanMap[r.sku] ?? '').trim() : undefined,
    }))
    if (keputusan.some((k) => !k.aksi)) {
      setError('Tentukan Setujui atau Tolak untuk setiap barang')
      return
    }
    if (keputusan.some((k) => k.aksi === 'tolak' && !k.alasan)) {
      setError('Alasan penolakan wajib diisi untuk setiap barang yang ditolak')
      return
    }
    setBusy(batchId)
    setError(null)
    try {
      const res = await fetch(`/api/pengajuan/${batchId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi: 'putuskan', keputusan }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        setError(json?.error ?? 'Gagal memproses')
        router.refresh()
        return
      }
      const hasil = new Map<string, string>(
        ((json?.hasil ?? []) as { sku: string; status: string }[]).map((h) => [h.sku, h.status]),
      )
      const now = new Date().toISOString()
      setRows((prev) =>
        prev.map((r) => {
          const status = hasil.get(r.sku)
          if (r.batch_id !== batchId || !status) return r
          return status === 'DITOLAK'
            ? {
                ...r,
                status,
                alasan_tolak: (alasanMap[r.sku] ?? '').trim() || null,
                ditolak_oleh: (json?.oleh as string | undefined) ?? r.ditolak_oleh,
                ditolak_at: now,
              }
            : { ...r, status }
        }),
      )
      setPutusanBatch(null)
      setKeputusanMap({})
      setAlasanMap({})
      router.refresh()
    } finally {
      setBusy(null)
    }
  }

  async function putuskan(
    batchId: string,
    sku: string,
    aksi: 'setuju' | 'kirim' | 'terima',
  ) {
    const key = `${batchId}:${sku}`
    setBusy(key)
    setError(null)
    try {
      const res = await fetch(`/api/pengajuan/${batchId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi, sku }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        setError(json?.error ?? 'Gagal memproses')
        return
      }
      setRows((prev) =>
        prev.map((r) =>
          r.batch_id === batchId && r.sku === sku
            ? {
                ...r,
                status:
                  aksi === 'setuju' ? 'DISETUJUI' : aksi === 'kirim' ? 'DIKIRIM' : 'DITERIMA',
              }
            : r,
        ),
      )
      router.refresh()
    } finally {
      setBusy(null)
    }
  }

  const groups = useMemo(() => {
    const map = new Map<string, PengajuanRow[]>()
    for (const r of tampil) {
      const arr = map.get(r.batch_id) ?? []
      arr.push(r)
      map.set(r.batch_id, arr)
    }
    return [...map.entries()].map(([batchId, items]) => ({ batchId, items }))
  }, [tampil])

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.2em] text-brand uppercase">
          Inventory · {mode === 'cabang' ? namaLokasi : 'Gudang Pusat'}
        </p>
        <h1 className="mt-1 font-heading text-4xl font-semibold tracking-[-0.03em] text-maroon">
          {mode === 'pusat' ? `Pengajuan Restock`: 'History Pengajuan'}

        </h1>
        <span aria-hidden className="mt-2 block h-1 w-12 rounded-full bg-linear-to-r from-brand to-emas" />
        <p className="mt-3 text-sm text-muted-foreground">
          {mode === 'cabang'
            ? `${namaLokasi} · pembuatan pengajuan baru di Inventory Cabang · ${nDiajukan} menunggu`
            : `Keputusan Gudang Pusat · ${nDiajukan} menunggu`}
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      {adaBaru && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800"
        >
          <span>{pendingCount} pengajuan menunggu keputusan</span>
          <button
            type="button"
            onClick={() => setBannerDismissed(pendingCount)}
            className="shrink-0 rounded-md px-2 py-1 text-xs font-medium hover:bg-amber-100 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
          >
            Tutup
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {(mode === 'pusat'
          ? [...PENGAJUAN_STATUS.filter((s) => s !== 'DIBATALKAN'), 'semua']
          : ['semua', ...PENGAJUAN_STATUS.filter((s) => s !== 'DIBATALKAN')]
        ).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            aria-pressed={filter === s}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[15px] tabular-nums focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none ${
              filter === s
                ? 'border-brand bg-brand font-semibold text-white'
                : 'border-input hover:bg-muted'
            }`}
          >
            {s === 'semua' ? 'Semua' : s}
            <span className={filter === s ? 'opacity-80' : 'text-muted-foreground'}>
              {s === 'semua' ? rows.length : rows.filter((r) => statusNorm(r.status) === s).length}
            </span>
          </button>
        ))}
      </div>

       {groups.length ? (
         <ul className="space-y-5">
           {groups.map(({ batchId, items }) => {
             const first = items[0]
             const diajukanItems = items.filter((r) => r.status === 'DIAJUKAN')
             const nSetuju = diajukanItems.filter((r) => keputusanMap[r.sku] === 'setuju').length
             const nTolak = diajukanItems.filter((r) => keputusanMap[r.sku] === 'tolak').length
             const lengkap = diajukanItems.every((r) => {
               const k = keputusanMap[r.sku]
               return k === 'setuju' || (k === 'tolak' && Boolean((alasanMap[r.sku] ?? '').trim()))
             })
             return (
               <li key={batchId}>
                 <Card className="py-0">
                   <CardContent className="p-4 sm:p-5">
                     <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                       <div className="min-w-0 flex-1">
                         <div className="flex flex-wrap items-center gap-2">
                           <span className="text-lg font-semibold">Batch {batchId}</span>
                         </div>
                         <div className="flex items-center gap-3 text-sm text-muted-foreground">
                           <span className="font-bold">{first.nama_lokasi}</span>
                           <span>Masuk {fmtDate(first.created_at)}</span>
                         </div>
                       </div>
                      </div>

                      {initialBatch && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-brand/30 bg-brand/5 px-3 py-2 text-sm">
                          <span>
                            Menampilkan batch <span className="font-semibold">{initialBatch}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => router.replace('/inventory/history')}
                            className="rounded-full border border-input px-3 py-1 text-xs font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                          >
                            Tampilkan semua
                          </button>
                        </div>
                      )}

                      {mode === 'pusat' && diajukanItems.length > 0 && (
                        putusanBatch === batchId ? (
                          <div className="mt-3 space-y-3 rounded-lg border border-brand/30 bg-brand/5 p-3">
                            <div>
                              <p className="text-sm font-semibold text-maroon">
                                Keputusan untuk {diajukanItems.length} barang
                              </p>
                              <p className="text-sm text-muted-foreground">
                                Pilih Setujui/Tolak per barang, lalu simpan sekali untuk batch ini.
                              </p>
                            </div>
                            {diajukanItems.map((r) => {
                              const k = keputusanMap[r.sku]
                              return (
                                <div key={r.sku} className="rounded-lg border border-input bg-background p-3">
                                  <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <p className="text-[15px] font-medium">{r.nama_barang ?? r.sku}</p>
                                      <p className="text-xs text-muted-foreground tabular-nums">
                                        {fmtNum(r.qty)} pcs · stok pusat {fmtNum(stokPusat[r.sku] ?? 0)}
                                      </p>
                                    </div>
                                    <div className="flex shrink-0 gap-2">
                                      <button
                                        type="button"
                                        aria-pressed={k === 'setuju'}
                                        onClick={() =>
                                          setKeputusanMap((prev) => ({ ...prev, [r.sku]: 'setuju' }))
                                        }
                                        className={`inline-flex h-9 items-center rounded-full border px-4 text-[15px] font-semibold focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none ${
                                          k === 'setuju'
                                            ? 'border-green-600 bg-green-600 text-white'
                                            : 'border-input hover:bg-muted'
                                        }`}
                                      >
                                        Setujui
                                      </button>
                                      <button
                                        type="button"
                                        aria-pressed={k === 'tolak'}
                                        onClick={() => setKeputusanMap((prev) => ({ ...prev, [r.sku]: 'tolak' }))}
                                        className={`inline-flex h-9 items-center rounded-full border px-4 text-[15px] font-semibold focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:outline-none ${
                                          k === 'tolak'
                                            ? 'border-red-600 bg-red-600 text-white'
                                            : 'border-input hover:bg-muted'
                                        }`}
                                      >
                                        Tolak
                                      </button>
                                    </div>
                                  </div>
                                  {k === 'tolak' && (
                                    <textarea
                                      value={alasanMap[r.sku] ?? ''}
                                      onChange={(e) =>
                                        setAlasanMap((prev) => ({ ...prev, [r.sku]: e.target.value }))
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === 'Escape') {
                                          setPutusanBatch(null)
                                          setKeputusanMap({})
                                          setAlasanMap({})
                                        }
                                      }}
                                      maxLength={500}
                                      rows={2}
                                      autoFocus
                                      aria-label={`Alasan penolakan ${r.nama_barang ?? r.sku}`}
                                      placeholder="Alasan penolakan — contoh: stok pusat sedang kosong"
                                      className="mt-2 w-full rounded-lg border border-input bg-white px-3 py-2 text-[15px] focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
                                    />
                                  )}
                                </div>
                              )
                            })}
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <span className="mr-auto text-sm text-muted-foreground tabular-nums">
                                {nSetuju} disetujui · {nTolak} ditolak ·{' '}
                                {diajukanItems.length - nSetuju - nTolak} belum dipilih
                              </span>
                              <button
                                type="button"
                                disabled={busy === batchId || !lengkap}
                                onClick={() => simpanKeputusan(batchId, diajukanItems)}
                                className="inline-flex h-9 items-center rounded-full bg-brand px-4 text-[15px] font-bold text-white hover:bg-brand-hover disabled:opacity-50"
                              >
                                {busy === batchId ? '…' : 'Simpan Keputusan'}
                              </button>
                              <button
                                type="button"
                                disabled={busy === batchId}
                                onClick={() => {
                                  setPutusanBatch(null)
                                  setKeputusanMap({})
                                  setAlasanMap({})
                                }}
                                className="inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted disabled:opacity-50"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-3">
                            <button
                              type="button"
                              disabled={busy === batchId}
                              onClick={() => {
                                setPutusanBatch(batchId)
                                setKeputusanMap({})
                                setAlasanMap({})
                              }}
                              className="inline-flex h-9 items-center rounded-full bg-emas px-4 text-[15px] font-bold text-maroon hover:bg-emas-hover disabled:opacity-50"
                            >
                              Beri Keputusan ({diajukanItems.length})
                            </button>
                          </div>
                        )
                      )}

                      <ul className="mt-3 space-y-4">
                       {items.map((r) => {
                         const key = `${batchId}:${r.sku}`
                         const sibuk = busy === key
                         return (
                           <li key={key} className="rounded-lg border border-input p-3">
                             <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold">{r.nama_barang ?? r.sku}</span>
                                    <span
                                      className={`inline-block rounded border px-2 py-0.5 text-[11px] font-bold tracking-widest uppercase ${PILL[r.status] ?? ''}`}
                                    >
                                      {r.status}
                                    </span>
                                  </div>
                                  <div className="text-[15px] tabular-nums text-muted-foreground">
                                    <span>{fmtNum(r.qty)} pcs</span>
                                  </div>
                                 {r.status === 'DITOLAK' && (
                                   <div className="text-sm text-red-700">
                                     <span className="font-medium">Alasan:</span>{' '}
                                     {r.alasan_tolak || 'Tanpa alasan (data lama)'}
                                     {r.nama_penolak && (
                                       <span className="text-muted-foreground"> · oleh {r.nama_penolak}</span>
                                     )}
                                   </div>
                                 )}
                               </div>
                                <div className="flex shrink-0 gap-2">
                                 {r.status === 'DIAJUKAN' && mode === 'cabang' && (
                                   <button
                                     type="button"
                                     disabled={sibuk}
                                     onClick={() => batalkan(batchId, r.sku)}
                                     className="inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted disabled:opacity-50"
                                   >
                                     {sibuk ? '…' : 'Batalkan'}
                                   </button>
                                 )}
                                 {r.status === 'DISETUJUI' && mode === 'pusat' && (
                                   <button
                                     type="button"
                                     disabled={sibuk}
                                     onClick={() => putuskan(batchId, r.sku, 'kirim')}
                                     className="inline-flex h-9 items-center rounded-full bg-emas px-4 text-[15px] font-bold text-maroon hover:bg-emas-hover disabled:opacity-50"
                                   >
                                     {sibuk ? '…' : 'Kirim'}
                                   </button>
                                 )}
                                 {r.status === 'DIKIRIM' && mode === 'cabang' && (
                                   <button
                                     type="button"
                                     disabled={sibuk}
                                     onClick={() => putuskan(batchId, r.sku, 'terima')}
                                     className="inline-flex h-9 items-center rounded-full bg-emas px-4 text-[15px] font-bold text-maroon hover:bg-emas-hover disabled:opacity-50"
                                   >
                                     {sibuk ? '…' : 'Terima'}
                                   </button>
                                 )}
                               </div>
                             </div>
                           </li>
                         )
                       })}
                     </ul>
                   </CardContent>
                 </Card>
               </li>
             )
           })}
         </ul>
       ) : (
        <Card>
          <CardContent className="px-4 py-10 text-center">
            <p className="text-lg font-medium">Belum ada pengajuan{filter === 'semua' ? '' : ` ${filter}`}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === 'cabang' ? 'Ajukan restock ke Gudang Pusat lewat form di atas.' : 'Pengajuan cabang yang masuk tampil di sini.'}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}