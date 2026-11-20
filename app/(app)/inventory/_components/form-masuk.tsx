'use client'

import { useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { fmtNum, fmtRp } from '@/lib/utils/format'
import { inputCls } from './input-cls'

export type MasterRow = { sku: string; nama_barang: string; satuan: string | null }

type Baris = { key: string; nama: string; qty: string; harga: string; satuan: string; exp: string }

export default function FormMasuk({
  open,
  onClose,
  master,
  onSelesai,
}: {
  open: boolean
  onClose: () => void
  master: MasterRow[]
  onSelesai: (peringatan: string | null) => void
}) {
  const baru = (): Baris => ({ key: crypto.randomUUID(), nama: '', qty: '', harga: '', satuan: '', exp: '' })
  const [rows, setRows] = useState<Baris[]>(() => [baru()])
  const [error, setError] = useState<string | null>(null)
  const [menyimpan, setMenyimpan] = useState(false)

  function ubah(key: string, patch: Partial<Baris>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }

  // Nama cocok master -> satuan ikut master (tetap bisa diedit manual).
  function ubahNama(key: string, nama: string) {
    const cocok = master.find((m) => m.nama_barang.trim().toLowerCase() === nama.trim().toLowerCase())
    ubah(key, cocok?.satuan ? { nama, satuan: cocok.satuan } : { nama })
  }

  function hapus(key: string) {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev))
  }

  function tambah() {
    setRows((prev) => [...prev, baru()])
  }

  const terisi = rows.filter((r) => r.nama.trim() || r.qty.trim() || r.harga.trim())
  const totalNilai = terisi.reduce((s, r) => {
    const q = Number(r.qty)
    const h = Number(r.harga)
    return s + (Number.isFinite(q) && Number.isFinite(h) && q > 0 && h > 0 ? q * h : 0)
  }, 0)
  const totalQty = terisi.reduce((s, r) => {
    const q = Number(r.qty)
    return s + (Number.isFinite(q) && q > 0 ? q : 0)
  }, 0)

  async function simpan() {
    setError(null)
    if (!terisi.length) {
      setError('Isi minimal satu baris barang')
      return
    }
    const namaTerpakai = new Set<string>()
    const items: { nama_barang: string; qty: number; harga_beli: number; satuan: string | null; tanggal_exp: string | null }[] = []
    for (const [i, r] of terisi.entries()) {
      const nama = r.nama.trim()
      if (!nama) {
        setError(`Baris ${i + 1}: nama barang wajib diisi`)
        return
      }
      const kunci = nama.toLowerCase()
      if (namaTerpakai.has(kunci)) {
        setError(`Baris ${i + 1}: "${nama}" dobel — gabungkan qty-nya`)
        return
      }
      namaTerpakai.add(kunci)
      const qty = Number(r.qty)
      if (!Number.isInteger(qty) || qty < 1) {
        setError(`Baris ${i + 1}: qty harus bilangan bulat ≥ 1`)
        return
      }
      const harga = Number(r.harga)
      if (r.harga.trim() === '' || !Number.isFinite(harga) || harga < 0) {
        setError(`Baris ${i + 1}: harga beli wajib diisi`)
        return
      }
      items.push({
        nama_barang: nama,
        qty,
        harga_beli: harga,
        satuan: r.satuan.trim() || null,
        tanggal_exp: r.exp.trim() || null,
      })
    }

    setMenyimpan(true)
    try {
      const res = await fetch('/api/inventory/pusat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        const gagal = Array.isArray(json?.gagal) ? json.gagal : []
        setError(
          gagal.length
            ? gagal.map((g: { baris: number; nama: string; error: string }) => `Baris ${g.baris} (${g.nama}): ${g.error}`).join(' · ')
            : (json?.error ?? 'Gagal catat barang masuk'),
        )
        return
      }
      const gagal = Array.isArray(json?.gagal) ? json.gagal : []
      const pesan = gagal.length
        ? `${json.sukses?.length ?? 0} baris tersimpan, ${gagal.length} gagal: ` +
          gagal.map((g: { baris: number; error: string }) => `baris ${g.baris} — ${g.error}`).join('; ')
        : null
      setRows([baru()])
      onSelesai(pesan)
    } finally {
      setMenyimpan(false)
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          setError(null)
          onClose()
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl bg-background shadow-lg">
          <div className="border-b px-5 py-4">
            <Dialog.Title className="text-lg font-semibold text-brand">Barang Masuk</Dialog.Title>
            <p className="mt-1 text-sm text-muted-foreground">
              Satu faktur, banyak baris. HPP rata-rata dihitung otomatis per barang.
            </p>
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-5">
            <datalist id="list-barang-masuk">
              {master.map((m) => (
                <option key={m.sku} value={m.nama_barang} />
              ))}
            </datalist>
            {rows.map((r, i) => (
              <div
                key={r.key}
                className="grid gap-2 rounded-lg border p-2 sm:grid-cols-[minmax(0,2fr)_72px_110px_88px_150px_36px] sm:items-end"
              >
                <label className="block">
                  <span className="mb-1 block text-xs text-muted-foreground">Nama barang {i + 1}</span>
                  <input
                    list="list-barang-masuk"
                    value={r.nama}
                    onChange={(e) => ubahNama(r.key, e.target.value)}
                    placeholder="Ketik nama barang…"
                    className={`${inputCls} w-full`}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-muted-foreground">Qty</span>
                  <input
                    value={r.qty}
                    onChange={(e) => ubah(r.key, { qty: e.target.value })}
                    placeholder="0"
                    inputMode="numeric"
                    className={`${inputCls} w-full`}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-muted-foreground">Harga beli</span>
                  <input
                    value={r.harga}
                    onChange={(e) => ubah(r.key, { harga: e.target.value })}
                    placeholder="cth. 15000"
                    inputMode="numeric"
                    className={`${inputCls} w-full`}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-muted-foreground">Satuan</span>
                  <input
                    value={r.satuan}
                    onChange={(e) => ubah(r.key, { satuan: e.target.value })}
                    placeholder="Pcs"
                    className={`${inputCls} w-full`}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-muted-foreground">Exp (opsional)</span>
                  <input
                    type="date"
                    value={r.exp}
                    onChange={(e) => ubah(r.key, { exp: e.target.value })}
                    className={`${inputCls} w-full`}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => hapus(r.key)}
                  disabled={rows.length === 1}
                  aria-label={`Hapus baris ${i + 1}`}
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-input text-muted-foreground hover:bg-muted disabled:opacity-40 sm:mb-0"
                >
                  ×
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={tambah}
              className="inline-flex h-9 items-center rounded-lg border border-dashed border-input px-3 text-[15px] text-muted-foreground hover:bg-muted"
            >
              + Tambah baris
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
              <span className="text-muted-foreground tabular-nums">
                {fmtNum(totalQty)} unit · {terisi.length} baris
              </span>
              <span className="font-semibold text-brand tabular-nums">
                Nilai {fmtRp(totalNilai)}
              </span>
            </div>

            {error && (
              <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t bg-muted/20 px-5 py-4">
            <Dialog.Close className="inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted">
              Batal
            </Dialog.Close>
            <button
              type="button"
              disabled={menyimpan}
              onClick={simpan}
              className="inline-flex h-9 items-center rounded-full bg-emas px-4 text-[15px] font-bold text-maroon hover:bg-emas-hover disabled:opacity-50"
            >
              {menyimpan ? 'Menyimpan…' : 'Simpan semua'}
            </button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
