'use client'

import { useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Input } from '@/components/ui/input'

export default function KonfirmasiHapusOrders({
  ids,
  berbayarIds = [],
  busy,
  onClose,
  onHapus,
}: {
  ids: number[]
  berbayarIds?: number[]
  busy: boolean
  onClose: () => void
  onHapus: () => void
}) {
  const [ketik, setKetik] = useState('')
  const perlu = berbayarIds.length > 0
  const siap = !perlu || ketik.trim().toUpperCase() === 'HAPUS'

  return (
    <Dialog.Root
      open={ids.length > 0}
      onOpenChange={(v) => {
        if (!v) {
          setKetik('')
          onClose()
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-background p-4 shadow-lg sm:p-5">
          <Dialog.Title className="text-lg font-semibold text-red-700">
            Hapus {ids.length} pesanan?
          </Dialog.Title>
          <p className="mt-2 text-[15px]">
            Pesanan terpilih: {ids.slice(0, 8).join(', ')}
            {ids.length > 8 ? ` dan ${ids.length - 8} lainnya` : ''}.
          </p>
          <p className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            Rincian order, pembayaran, transaksi, dan notifikasi gateway ikut terhapus. VA aktif
            dibatalkan. Notifikasi tetap disimpan tanpa tautan transaksi. Tidak bisa dipulihkan.
          </p>

          {perlu && (
            <div className="mt-3 rounded-lg border border-red-400 bg-red-50 px-3 py-2 text-sm text-red-700">
              <p className="font-semibold">
                {berbayarIds.length} pesanan sudah dibayar (LUNAS/sebagian).
              </p>
              <p className="mt-1">
                Pembayaran, pendapatan di laporan penjualan, arus kas, HPP, dan biaya PO ke
                vendor ikut terhapus. Notifikasi gateway kehilangan tautan transaksi. Tidak bisa
                dipulihkan.
              </p>
              <label htmlFor="konfirmasi-hapus-bayar" className="mt-2 block font-medium">
                Ketik HAPUS untuk melanjutkan
              </label>
              <Input
                id="konfirmasi-hapus-bayar"
                value={ketik}
                onChange={(e) => setKetik(e.target.value)}
                autoComplete="off"
                className="mt-1 bg-white"
              />
            </div>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <Dialog.Close className="inline-flex min-h-11 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted">
              Batal
            </Dialog.Close>
            <button
              type="button"
              disabled={busy || !siap}
              onClick={onHapus}
              className="inline-flex min-h-11 items-center rounded-full bg-red-500 px-4 text-[15px] font-bold text-white hover:bg-red-600 focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:outline-none disabled:opacity-50"
            >
              {busy ? 'Menghapus…' : `Hapus ${ids.length} pesanan`}
            </button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
