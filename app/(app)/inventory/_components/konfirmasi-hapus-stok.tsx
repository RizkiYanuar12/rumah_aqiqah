'use client'

import { Dialog } from '@base-ui/react/dialog'
import { fmtNum, fmtRp } from '@/lib/utils/format'

type Item = {
  sku: string
  nama_barang?: string | null
  stock: number | null
  satuan?: string | null
  hpp_average: number | null
}

export function KonfirmasiHapusStok({
  item,
  busy,
  onClose,
  onHapus,
}: {
  item: Item | null
  busy: string | null
  onClose: () => void
  onHapus: (nama: string) => void
}) {
  const nama = item ? (item.nama_barang ?? item.sku) : ''
  const sedangHapus = busy === `hapus-${nama}`

  return (
    <Dialog.Root open={item !== null} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-background p-4 shadow-lg sm:p-5">
          <Dialog.Title className="text-lg font-semibold text-red-700">Hapus barang ini?</Dialog.Title>
          {item && (
            <>
              <p className="mt-2 text-[15px]">
                <span className="font-medium">{nama}</span> · stok {fmtNum(item.stock)} {item.satuan ?? ''}
              </p>
              {Number(item.stock) > 0 ? (
                <p className="mt-3 rounded-lg border border-emas/70 bg-emas/15 px-3 py-2 text-sm text-maroon">
                  Stok masih {fmtNum(item.stock)} — barang tidak bisa dihapus. Habiskan dulu stoknya.
                </p>
              ) : (
                <p className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                  HPP rata-rata ({fmtRp(item.hpp_average)}) dan Min. stok ikut terhapus, tidak bisa dipulihkan.
                </p>
              )}
              <div className="mt-4 flex justify-end gap-2">
                <Dialog.Close className="inline-flex h-9 items-center rounded-lg border border-input px-3 text-[15px] hover:bg-muted">
                  Batal
                </Dialog.Close>
                <button
                  type="button"
                  disabled={sedangHapus}
                  onClick={() => onHapus(nama)}
                  className="inline-flex h-9 items-center rounded-full bg-red-500 px-4 text-[15px] font-bold text-white hover:bg-red-600 focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:outline-none disabled:opacity-50"
                >
                  {sedangHapus ? '…' : 'Hapus'}
                </button>
              </div>
            </>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
