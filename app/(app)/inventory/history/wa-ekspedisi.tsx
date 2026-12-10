'use client'

import { useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { MessageCircle } from 'lucide-react'
import { waMeLink } from '@/lib/closing'
import { pesanWaEkspedisi, type EkspedisiOpt } from '@/lib/inventory/ekspedisi'
import { inputCls } from '../_components/input-cls'

type BarangWa = { nama_barang: string | null; sku: string; qty: number }

export default function WaEkspedisi({
  batchId,
  tujuan,
  barang,
  daftarAwal,
}: {
  batchId: string
  tujuan: string
  barang: BarangWa[]
  daftarAwal: EkspedisiOpt[]
}) {
  const [prevAwal, setPrevAwal] = useState<EkspedisiOpt[]>(daftarAwal)
  const [daftar, setDaftar] = useState<EkspedisiOpt[]>(daftarAwal)
  const [open, setOpen] = useState(false)
  if (prevAwal !== daftarAwal) {
    setPrevAwal(daftarAwal)
    setDaftar(daftarAwal)
  }
  const [pilih, setPilih] = useState('')
  const [namaBaru, setNamaBaru] = useState('')
  const [noBaru, setNoBaru] = useState('')
  const [pesan, setPesan] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [menyimpan, setMenyimpan] = useState(false)

  function buka() {
    setError(null)
    setPilih(daftar[0]?.id ?? '__baru__')
    setPesan(pesanWaEkspedisi({ batchId, tujuan, barang }))
    setOpen(true)
  }

  async function tambahEkspedisi() {
    setError(null)
    if (!namaBaru.trim() || !noBaru.trim()) {
      setError('Nama dan nomor WhatsApp wajib diisi')
      return
    }
    setMenyimpan(true)
    try {
      const res = await fetch('/api/ekspedisi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nama: namaBaru, no_hp: noBaru }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        setError(json?.error ?? 'Gagal menambah ekspedisi')
        return
      }
      const ekspedisi = json?.ekspedisi as EkspedisiOpt
      setDaftar((prev) => [...prev, ekspedisi])
      setPilih(ekspedisi.id)
      setNamaBaru('')
      setNoBaru('')
    } finally {
      setMenyimpan(false)
    }
  }

  function bukaWa() {
    const ekspedisi = daftar.find((e) => e.id === pilih)
    const link = waMeLink(ekspedisi?.no_hp, pesan.trim())
    if (!link) {
      setError('Pilih ekspedisi dengan nomor WhatsApp yang valid')
      return
    }
    window.open(link, '_blank', 'noopener,noreferrer')
    setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        onClick={buka}
        aria-label={`Hubungi ekspedisi untuk batch ${batchId}`}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-input px-2.5 text-xs hover:bg-muted"
      >
        <MessageCircle className="size-3.5" aria-hidden />
        WA Ekspedisi
      </button>

      <Dialog.Root
        open={open}
        onOpenChange={(v) => {
          if (!v) {
            setError(null)
            setOpen(false)
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl bg-background shadow-lg">
            <div className="border-b px-5 py-4">
              <Dialog.Title className="text-lg font-semibold text-brand">WA Ekspedisi</Dialog.Title>
              <p className="mt-1 text-sm text-muted-foreground">
                Batch {batchId} · tujuan {tujuan}. Pesan dibuka di WhatsApp, kirim oleh Anda.
              </p>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5">
              <label className="block">
                <span className="mb-1 block text-xs text-muted-foreground">Ekspedisi</span>
                <select
                  value={pilih}
                  onChange={(e) => setPilih(e.target.value)}
                  className={`${inputCls} w-full`}
                >
                  {!daftar.length && <option value="__baru__">Belum ada ekspedisi — tambah baru</option>}
                  {daftar.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nama} · {e.no_hp}
                    </option>
                  ))}
                  {daftar.length > 0 && <option value="__baru__">+ Tambah ekspedisi baru</option>}
                </select>
              </label>

              {pilih === '__baru__' && (
                <div className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs text-muted-foreground">Nama ekspedisi</span>
                    <input
                      value={namaBaru}
                      onChange={(e) => setNamaBaru(e.target.value)}
                      placeholder="cth. Jasa Kirim ABC"
                      className={`${inputCls} w-full`}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs text-muted-foreground">No. WhatsApp</span>
                    <input
                      value={noBaru}
                      onChange={(e) => setNoBaru(e.target.value)}
                      placeholder="08xxxxxxxxxx"
                      inputMode="tel"
                      className={`${inputCls} w-full`}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={menyimpan}
                    onClick={tambahEkspedisi}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-maroon/25 px-3 text-sm font-semibold text-maroon hover:bg-maroon/5 disabled:opacity-50 sm:col-span-2"
                  >
                    {menyimpan ? 'Menyimpan…' : 'Simpan ekspedisi'}
                  </button>
                </div>
              )}

              <label className="block">
                <span className="mb-1 block text-xs text-muted-foreground">Pesan WhatsApp (bisa diedit)</span>
                <textarea
                  value={pesan}
                  onChange={(e) => setPesan(e.target.value)}
                  rows={9}
                  className={`${inputCls} h-auto w-full py-2 leading-relaxed`}
                />
              </label>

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
                onClick={bukaWa}
                className="inline-flex h-9 items-center rounded-full bg-emas px-4 text-[15px] font-bold text-maroon hover:bg-emas-hover"
              >
                Buka WhatsApp
              </button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
