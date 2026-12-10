'use client'

import { useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Plus } from 'lucide-react'
import { type EkspedisiOpt } from '@/lib/inventory/ekspedisi'
import { inputCls } from '../_components/input-cls'

export default function TambahEkspedisi({
  onAdded,
}: {
  onAdded: (e: EkspedisiOpt) => void
}) {
  const [open, setOpen] = useState(false)
  const [nama, setNama] = useState('')
  const [noHp, setNoHp] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [menyimpan, setMenyimpan] = useState(false)

  async function simpan() {
    setError(null)
    if (!nama.trim() || !noHp.trim()) {
      setError('Nama dan nomor WhatsApp wajib diisi')
      return
    }
    setMenyimpan(true)
    try {
      const res = await fetch('/api/ekspedisi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nama, no_hp: noHp }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) {
        setError(json?.error ?? 'Gagal menambah ekspedisi')
        return
      }
      onAdded(json?.ekspedisi as EkspedisiOpt)
      setNama('')
      setNoHp('')
      setOpen(false)
    } finally {
      setMenyimpan(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setError(null); setOpen(true) }}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-input px-3 text-[15px] font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
      >
        <Plus className="h-4 w-4" aria-hidden />
        Tambah Ekspedisi
      </button>

      <Dialog.Root open={open} onOpenChange={(v) => { if (!v) { setError(null); setOpen(false) } }}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-background shadow-lg">
            <div className="border-b px-5 py-4">
              <Dialog.Title className="text-lg font-semibold text-brand">Tambah Ekspedisi</Dialog.Title>
              <p className="mt-1 text-sm text-muted-foreground">Simpan ekspedisi untuk dipakai saat kirim pengajuan.</p>
            </div>
            <div className="space-y-3 p-5">
              <label className="block">
                <span className="mb-1 block text-xs text-muted-foreground">Nama ekspedisi</span>
                <input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="cth. Jasa Kirim ABC" className={`${inputCls} w-full`} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs text-muted-foreground">No. WhatsApp</span>
                <input value={noHp} onChange={(e) => setNoHp(e.target.value)} placeholder="08xxxxxxxxxx" inputMode="tel" className={`${inputCls} w-full`} />
              </label>
              {error && <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            </div>
            <div className="flex justify-end gap-2 border-t bg-muted/20 px-5 py-4">
              <Dialog.Close className="inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted">Batal</Dialog.Close>
              <button type="button" disabled={menyimpan} onClick={simpan} className="inline-flex h-9 items-center rounded-full bg-emas px-4 text-[15px] font-bold text-maroon hover:bg-emas-hover disabled:opacity-50">
                {menyimpan ? 'Menyimpan…' : 'Simpan'}
              </button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
