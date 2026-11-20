'use client'

import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import OrderForm, { type OrderFormValues } from '../../../closing/_components/order-form'
import type { BomPaket, OlahanOpt, PaketOpt } from '../../../closing/_components/order-sections'
import type { AlternatifOpt, HargaJualGridRow, HppKomponenOpt, HppPaket, HppPriceView } from '@/lib/hpp-types'

export type UbahInitial = OrderFormValues

// Form ubah isi pesanan: tampil sama seperti form closing, nilai terisi awal.
// Data customer read-only (milik closing); status tidak tersentuh di sini.
export default function FormUbahOrder({
  orderId,
  status,
  terminal,
  customer,
  paket,
  olahan,
  resep,
  hpp,
  alternatif,
  komponenMaster,
  gridHarga,
  hppPrice,
  initial,
}: {
  orderId: number
  status: string | null
  terminal: boolean
  customer: { nama: string; no_hp: string; alamat: string }
  paket: PaketOpt[]
  olahan: OlahanOpt[]
  resep: BomPaket[]
  hpp: HppPaket[]
  alternatif?: AlternatifOpt[]
  komponenMaster: HppKomponenOpt[]
  gridHarga: HargaJualGridRow[]
  hppPrice: HppPriceView[]
  initial: UbahInitial
}) {
  const router = useRouter()

  return (
    <OrderForm
      title="Ubah Pesanan"
      subtitle={`${customer.nama} · ${customer.no_hp} · status: ${status ?? '—'}`}
      banner={
        terminal ? (
          <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            Pesanan batal tidak bisa diubah.
          </p>
        ) : undefined
      }
      customerComplete
      reviewCustomer={
        <p className="text-sm">
          <span className="font-medium">{customer.nama}</span> · {customer.no_hp}
        </p>
      }
      customerCard={
        <Card>
          <CardHeader className="text-lg font-semibold text-[#c2185b]">1. Data customer (tidak bisa diubah di sini)</CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-1.5">
              <p className="text-[11px] tracking-widest text-muted-foreground uppercase">Nama</p>
              <p className="text-[15px] font-medium">{customer.nama}</p>
            </div>
            <div className="grid gap-1.5">
              <p className="text-[11px] tracking-widest text-muted-foreground uppercase">No. HP</p>
              <p className="text-[15px] tabular-nums">{customer.no_hp}</p>
            </div>
            <div className="grid gap-1.5 md:col-span-2">
              <p className="text-[11px] tracking-widest text-muted-foreground uppercase">Alamat</p>
              <p className="text-[15px]">{customer.alamat}</p>
            </div>
          </CardContent>
        </Card>
      }
      paket={paket}
      olahan={olahan}
      resep={resep}
      hpp={hpp}
      alternatif={alternatif}
      komponenMaster={komponenMaster}
      gridHarga={gridHarga}
      hppPrice={hppPrice}
      initial={initial}
      showTanggal={false}
      submitLabel="Simpan Perubahan"
      onSubmit={async (v) => {
        const res = await fetch(`/api/orders/${orderId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            paket_id: v.paketId,
            qty: v.qty,
            olahan_daging: v.dagingId,
            olahan_jeroan: v.jeroanId,
            addons: Object.entries(v.addonQty).map(([id_paket, q]) => ({ id_paket, qty: q })),
            inventory: v.invRows.map((r) => ({ sku: r.sku, qty: r.qty, harga: Number(r.harga) || 0 })),
            pilihan_komponen: Object.values(v.pilihan),
            komponen_custom: v.komponenCustom,
            porsi_custom: v.porsiCustom,
            tipe_pembayaran: v.tipe,
            metode_pembayaran: v.metode,
            diskon: Number(v.diskon) || 0,
            jarak_kirim_hewan: v.jarakKirimHewan.trim() === '' ? null : Number(v.jarakKirimHewan),
            jarak_kirim_dekorasi:
              v.jarakKirimDekorasi.trim() === '' ? null : Number(v.jarakKirimDekorasi),
            waktu_penyembelihan: v.tanggalPenyembelihan ? new Date(`${v.tanggalPenyembelihan}T12:00:00+07:00`).toISOString() : null,
            waktu_kirim: new Date(v.waktuKirim).toISOString(),
            waktu_tiba: new Date(v.waktuTiba).toISOString(),
          }),
        })
        const json = await res.json()
        if (!res.ok) return json.error ?? 'Gagal menyimpan perubahan'
        router.push('/orders')
        router.refresh()
        return null
      }}
    />
  )
}
