'use client'

import { useEffect } from 'react'
import Image from 'next/image'
import { Download, X } from 'lucide-react'
import { fmtDate, fmtRp } from '@/lib/utils/format'
import { adalahOngkirHewan, kategoriBisnisKomponen } from '@/lib/hpp-types'
import type { Tagihan } from '@/lib/payments/types'
import type { OrderRow } from '../daftar-orders'

export type SuratAnak = {
  nama_anak: string
  tanggal_lahir: string
  tempat_lahir: string
  jenis_kelamin: string
  nama_ayah: string
  nama_ibu: string,
  keterangan: string
}

const OLAHAN_LABEL: Record<string, string> = {
  OLAHAN_DAGING: 'daging',
  OLAHAN_TULANG_JEROAN: 'tulang/jeroan',
  OLAHAN_TUMIS: 'tumis',
  OLAHAN_TELUR: 'telur',
  OLAHAN_AYAM: 'ayam'
}

const TRACKING: Record<string, string> = {
  LUNAS: 'Lunas',
  ON_PROGRESS: 'Pembayaran Sebagian',
  BELUM_BAYAR: 'Menunggu Pembayaran',
}

const fmtHari = (iso?: string | null) =>
  !iso || isNaN(+new Date(iso))
    ? '-'
    : `${new Intl.DateTimeFormat('id-ID', { weekday: 'long', timeZone: 'Asia/Jakarta' }).format(new Date(iso))}, ${fmtDate(iso).replace(/\//g, '-')}`

const fmtJam = (iso?: string | null) =>
  !iso || isNaN(+new Date(iso))
    ? '-'
    : `${new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date(iso))} WIB`

const paketOf = (li: OrderRow['order_lines'][number]) =>
  Array.isArray(li.paket) ? (li.paket[0] ?? null) : (li.paket ?? null)

const Baris = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex gap-1">
    <span className="w-40 shrink-0 text-neutral-500">{label}</span>
    <span className="min-w-0 font-medium wrap-break-words">: {value}</span>
  </div>
)

const Th = ({ children, right = false }: { children: React.ReactNode; right?: boolean }) => (
  <th
    scope="col"
    className={`border border-neutral-300 bg-neutral-100 px-2 py-1 font-semibold ${right ? 'text-right' : 'text-left'}`}
  >
    {children}
  </th>
)

export default function SuratOrder({
  order,
  tagihan,
  anak = [],
  closerNama = null,
  onClose,
}: {
  order: OrderRow
  tagihan?: Tagihan
  anak?: SuratAnak[]
  closerNama?: string | null
  onClose: () => void
}) {
  const lines = (order.order_lines ?? []).filter(
    (li) => li.kategori === 'PAKET' || li.kategori === 'Additional & Upgrade',
  )
  const total = Number(order.harga_final) || 0
  const diskon = Number(order.diskon) || 0
  const terbayar = tagihan?.totalTerbayar ?? 0
  const sisa = tagihan?.sisaBayar ?? Math.max(0, total - terbayar)
  const tracking = TRACKING[tagihan?.statusBayar ?? 'BELUM_BAYAR'] ?? 'Menunggu Pembayaran'
  const komponenSnapshot = (order.order_lines ?? []).flatMap((line) => line.order_line_components ?? [])
  const totalKomponen = (items: typeof komponenSnapshot) =>
    items.reduce((sum, item) => sum + Number(item.qty) * Number(item.harga_satuan), 0)
  const ongkirHewan = komponenSnapshot.filter(
    (item) => kategoriBisnisKomponen(item.kategori_komponen, item.nama_komponen) === 'ONGKIR' && adalahOngkirHewan(item.nama_komponen),
  )
  const ongkirDekorasi = komponenSnapshot.filter(
    (item) => kategoriBisnisKomponen(item.kategori_komponen, item.nama_komponen) === 'ONGKIR' && item.nama_komponen.trim().toLowerCase() === 'ongkir dekorasi',
  )
  const dekorasi = komponenSnapshot.filter((item) => kategoriBisnisKomponen(item.kategori_komponen, item.nama_komponen) === 'DEKORASI')

  const namaCustomer = (order.closing?.nama_customer ?? '').replace(/[\\/:*?"<>|]/g, '').trim()

  // Judul halaman sebagai nama default "Save as PDF".
  useEffect(() => {
    const judulAwal = document.title
    document.title = `Detail Order ${namaCustomer || order.id_pesanan}.pdf`
    return () => {
      document.title = judulAwal
    }
  }, [namaCustomer, order.id_pesanan])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Surat detail order ${order.closing?.nama_customer ?? ''}`}
      data-cetak-wrapper
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        data-cetak
        className="max-h-[92vh] w-[min(1000px,96vw)] overflow-y-auto rounded-xl border bg-white text-neutral-900 shadow-2xl"
      >
      <div className="no-print sticky top-0 z-10 flex items-center justify-between gap-3 border-b bg-white px-5 py-3">
        <p className="text-sm font-semibold">Pratinjau surat</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
          >
            <Download className="size-4" aria-hidden />
            Unduh PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="inline-flex size-11 items-center justify-center rounded-lg border hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <div className="px-4 py-6 text-[13px] sm:px-6 print:px-0">
        <header className="border-b-2 border-neutral-800 pb-3 text-center">
          <Image
            src="/logo.png"
            alt="Rumah Aqiqah"
            width={120}
            height={36}
            className="mx-auto mb-2 block h-10 w-auto sm:h-14"
          />
          <p className="text-[11px] text-neutral-600">
            Jl. Golf Barat Raya No.36, Sukamiskin, Kec. Arcamanik, Kota Bandung, Jawa Barat 40293
            · 0851-0354-8744
          </p>
        </header>

        <h2 className="mt-4 text-center text-sm font-bold tracking-[0.25em] uppercase">
          Detail Order
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2">
          <Baris label="Id Transaksi" value={order.id_pesanan} />
          <Baris label="Tgl. Transaksi" value={fmtDate(order.tanggal_transaksi)} />
          <Baris label="Nama Customer" value={order.closing?.nama_customer ?? '-'} />
          <Baris label="Jenis" value={order.closing?.jenis_customer ?? '-'} />
          <Baris label="No. Handphone" value={order.closing?.no_hp ?? '-'} />
          <Baris label="Tipe" value={order.tipe_pembayaran ?? '-'} />
          <Baris label="Email" value={order.closing?.email_customer ?? '-'} />
          <Baris label="Payment Methode" value={order.metode_pembayaran ?? '-'} />
          <Baris label="Alamat" value={order.closing?.alamat ?? '-'} />
          <Baris label="Closer" value={closerNama ?? '-'} />
        </div>

        <h3 className="mt-5 border border-neutral-300 bg-neutral-100 px-2 py-1 text-[11px] font-bold tracking-[0.15em] uppercase">
          Data Anak
        </h3>
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr>
              <Th>Nama Anak</Th>
              <Th>Tgl. Lahir</Th>
              <Th>Tempat Lahir</Th>
              <Th>Jenis Kelamin</Th>
              <Th>Nama Ayah</Th>
              <Th>Nama Ibu</Th>
              <Th>Keterangan</Th>
            </tr>
          </thead>
          <tbody>
            {anak.length ? (
              anak.map((a, i) => (
                <tr key={i}>
                  <td className="border border-neutral-300 px-2 py-1 font-medium">{a.nama_anak}</td>
                  <td className="border border-neutral-300 px-2 py-1 whitespace-nowrap">
                    {fmtDate(a.tanggal_lahir)}
                  </td>
                  <td className="border border-neutral-300 px-2 py-1">{a.tempat_lahir}</td>
                  <td className="border border-neutral-300 px-2 py-1">{a.jenis_kelamin}</td>
                  <td className="border border-neutral-300 px-2 py-1">{a.nama_ayah}</td>
                  <td className="border border-neutral-300 px-2 py-1">{a.nama_ibu}</td>
                  <td className="border border-neutral-300 px-2 py-1">{a.keterangan}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="border border-neutral-300 px-2 py-2 text-center text-neutral-500">
                  -
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <h3 className="mt-5 border border-neutral-300 bg-neutral-100 px-2 py-1 text-[11px] font-bold tracking-[0.15em] uppercase">
          Detail Produk
        </h3>
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr>
              <Th>Produk</Th>
              <Th right>Total</Th>
              <Th right>Jenis Olahan</Th>
            </tr>
          </thead>
          <tbody>
            {lines.length ? (
              lines.map((li) => {
                const p = paketOf(li)
                return (
                  <tr key={li.id_baris}>
                    <td className="border border-neutral-300 px-2 py-1.5">
                      <span className="font-medium">{li.nama_item}</span>
                      <span className="text-neutral-500"> × {li.qty}</span>
                      {p?.jenis && <span className="block text-[10px] text-neutral-500">{p.jenis}</span>}
                      {li.kategori !== 'PAKET' && (
                        <span className="block text-[10px] text-neutral-500">Add-on</span>
                      )}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-right whitespace-nowrap tabular-nums">
                      {fmtRp(Number(li.qty) * Number(li.harga_satuan))}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-right">
                      {(li.order_olahan ?? []).length
                        ? (li.order_olahan ?? [])
                            .map((ol) => `${ol.nama_olahan} (${OLAHAN_LABEL[ol.kategori] ?? ol.kategori})`)
                            .join(', ')
                        : '-'}
                    </td>
                  </tr>
                )
              })
            ) : (
              <tr>
                <td colSpan={3} className="border border-neutral-300 px-2 py-2 text-center text-neutral-500">
                  Tanpa paket
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <section className="mt-4 rounded border border-neutral-300 px-3 py-2">
          <h3 className="text-[11px] font-bold tracking-[0.15em] uppercase">Rincian Ongkir &amp; Dekorasi</h3>
          <dl className="mt-1 grid gap-x-6 gap-y-0.5 sm:grid-cols-2">
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-500">Ongkir Hewan Aqiqah</dt>
              <dd className="font-medium tabular-nums">{fmtRp(totalKomponen(ongkirHewan))}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-500">Ongkir Dekorasi</dt>
              <dd className="font-medium tabular-nums">{fmtRp(totalKomponen(ongkirDekorasi))}</dd>
            </div>
            {dekorasi.length > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-neutral-500">Harga Dekorasi</dt>
                <dd className="font-medium tabular-nums">{fmtRp(totalKomponen(dekorasi))}</dd>
              </div>
            )}
          </dl>
        </section>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-0.5">
            <Baris label="Tanggal Penyembelihan" value={fmtHari(order.waktu_penyembelihan)} />
            <Baris label="Tanggal Kirim" value={fmtHari(order.jadwal_kirim)} />
            <Baris label="Jam Sampai" value={fmtJam(order.waktu_tiba)} />
          </div>
          <dl className="space-y-0.5 sm:justify-self-end sm:min-w-64">
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-500">Total Transaksi</dt>
              <dd className="font-medium tabular-nums">{fmtRp(total + diskon)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-500">Diskon</dt>
              <dd className="font-medium tabular-nums">{fmtRp(diskon)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-neutral-300 pt-0.5">
              <dt className="text-neutral-500">Total Setelah Diskon</dt>
              <dd className="font-semibold tabular-nums">{fmtRp(total)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-500">Total Bayar</dt>
              <dd className="font-medium tabular-nums">{fmtRp(total)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-neutral-500">DP/Bayar</dt>
              <dd className="font-medium tabular-nums">{fmtRp(terbayar)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-neutral-300 pt-0.5">
              <dt className="text-neutral-500">Sisa</dt>
              <dd className="font-semibold tabular-nums">{fmtRp(sisa)}</dd>
            </div>
          </dl>
        </div>

        <p className="mt-4 border-t border-neutral-300 pt-2">
          <span className="text-neutral-500">Status: </span>
          <span className="font-semibold">{tracking}</span>
        </p>
      </div>
      </div>
    </div>
  )
}
