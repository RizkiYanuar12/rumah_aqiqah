'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import OrderForm, { type FieldErrors, type OrderFormValues } from '../../../closing/_components/order-form'
import type { BomPaket, OlahanOpt, PaketOpt } from '../../../closing/_components/order-sections'
import type { AlternatifOpt, HargaJualGridRow, HppKomponenOpt, HppPaket, HppPriceView } from '@/lib/hpp-types'
import {
  JENIS_CUSTOMER,
  isEmailValid,
  isNoHpValid,
  waktuIsoWIB,
  waktuTibaIso,
  type KemitraanOpt,
  type SumberInformasiOpt,
} from '@/lib/closing'
import { anakFieldErrors } from '@/lib/anak'
import CustomerCard, { type CustomerValue } from './customer-card'

export type UbahInitial = OrderFormValues

const CUSTOMER_KEYS = ['nama', 'no_hp', 'email', 'alamat', 'jenis_customer', 'sumber', 'kemitraan']

function normalisasi(c: CustomerValue): CustomerValue {
  return {
    ...c,
    jenisCustomer: (JENIS_CUSTOMER as readonly string[]).includes(c.jenisCustomer)
      ? c.jenisCustomer
      : JENIS_CUSTOMER[0],
  }
}

function sama(a: CustomerValue, b: CustomerValue): boolean {
  return (
    a.nama === b.nama &&
    a.noHp === b.noHp &&
    a.email === b.email &&
    a.alamat === b.alamat &&
    a.jenisCustomer === b.jenisCustomer &&
    a.sumberInformasiId === b.sumberInformasiId &&
    a.kemitraanId === b.kemitraanId &&
    JSON.stringify(a.anak) === JSON.stringify(b.anak)
  )
}



// Paket/komposisi dibekukan sejak H-1. Field Bayar & jadwal ikut dibandingkan
// hanya saat jalur itu itself tidak tersedia (misal stok sudah dilepas).
function isiPesananBerubah(a: OrderFormValues, b: OrderFormValues, termasukBayar = false): boolean {
  const pick = (v: OrderFormValues) => ({
    paketId: v.paketId,
    qty: v.qty,
    dagingId: v.dagingId,
    jeroanId: v.jeroanId,
    addonQty: Object.entries(v.addonQty).sort(([x], [y]) => x.localeCompare(y)),
    invRows: v.invRows.map((r) => ({ sku: r.sku, qty: r.qty, harga: Number(r.harga) || 0 })),
    pilihan: Object.entries(v.pilihan).sort(([x], [y]) => x.localeCompare(y)),
    jenisHewan: v.jenisHewan,
    komponenCustom: v.komponenCustom.map((k) => ({
      id: k.hpp_components_id,
      qty: k.qty,
      jenis: k.jenis ?? '',
      tipe: k.tipe ?? '',
    })),
    porsiCustom: v.porsiCustom,
    ...(termasukBayar
      ? {
          tipe: v.tipe,
          metode: v.metode,
          diskon: v.diskon,
          jadwalKirim: v.jadwalKirim,
          waktuTiba: v.waktuTiba,
          jarakKirimHewan: v.jarakKirimHewan,
          hargaKirimHewan: v.hargaKirimHewan,
          jarakKirimDekorasi: v.jarakKirimDekorasi,
          tanggalPenyembelihan: v.tanggalPenyembelihan,
        }
      : {}),
  })
  return JSON.stringify(pick(a)) !== JSON.stringify(pick(b))
}

// Satu halaman: data customer/anak + isi pesanan disimpan bersama.
export default function FormUbahOrder({
  orderId,
  status,
  terminal,
  kunciOrder,
  bayarEditable,
  minKirim,
  minPenyembelihan,
  customer,
  closingId,
  sumberInformasi,
  kemitraan,
  namaCabang,
  punyaVaAktif,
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
  kunciOrder: boolean
  bayarEditable: boolean
  minKirim?: string
  minPenyembelihan?: string
  customer: CustomerValue
  closingId: number | null
  sumberInformasi: SumberInformasiOpt[]
  kemitraan: KemitraanOpt[]
  namaCabang: string
  punyaVaAktif: boolean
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
  const [cust, setCust] = useState<CustomerValue>(() => normalisasi(customer))
  const [custAwal] = useState<CustomerValue>(() => normalisasi(customer))
  const [custErrors, setCustErrors] = useState<FieldErrors>({})

  function clearCustError(key: string) {
    setCustErrors((prev) => {
      if (key === 'anak') {
        const next: FieldErrors = {}
        for (const [k, v] of Object.entries(prev)) if (!k.startsWith('anak.')) next[k] = v
        return next
      }
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  function validateCustomer(): FieldErrors {
    const e: FieldErrors = {}
    if (!cust.nama.trim()) e.nama = 'Nama customer wajib diisi'
    if (!cust.alamat.trim()) e.alamat = 'Alamat wajib diisi'
    if (!cust.noHp.trim()) e.no_hp = 'No HP wajib diisi'
    else if (!isNoHpValid(cust.noHp.trim())) e.no_hp = 'No HP diawali 08 dan minimal 10 angka'
    if (!cust.email.trim()) e.email = 'Email wajib diisi'
    else if (!isEmailValid(cust.email.trim())) e.email = 'Format email tidak valid (maks. 40 karakter)'
    if (!(JENIS_CUSTOMER as readonly string[]).includes(cust.jenisCustomer)) {
      e.jenis_customer = 'Pilih jenis customer'
    }
    if (!cust.sumberInformasiId) e.sumber = 'Pilih sumber informasi'
    const kemitraanTersedia = kemitraan.filter((k) => k.id_sumber_informasi === cust.sumberInformasiId)
    if (kemitraanTersedia.length && !cust.kemitraanId) e.kemitraan = 'Pilih detail kemitraan'
    Object.assign(e, anakFieldErrors(cust.anak))
    return e
  }

  const kustomerBerubah = !sama(cust, custAwal)

  const customerCard =
    closingId == null ? (
      <Card>
        <CardHeader className="text-lg font-semibold text-[#c2185b]">1. Data customer</CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Data customer tidak tersedia untuk pesanan ini.
        </CardContent>
      </Card>
    ) : (
      <fieldset disabled={terminal} className="m-0 min-w-0 border-0 p-0">
        <CustomerCard
          value={cust}
          onChange={setCust}
          errors={custErrors}
          onClearError={clearCustError}
          sumberInformasi={sumberInformasi}
          kemitraan={kemitraan}
          namaCabang={namaCabang}
          punyaVaAktif={punyaVaAktif}
        />
      </fieldset>
    )

  return (
    <OrderForm
      title={terminal ? 'Detail Pesanan' : kunciOrder ? 'Lihat Pesanan' : 'Ubah Pesanan'}
      subtitle={`${cust.nama} · ${cust.noHp} · status: ${status ?? '-'}`}
      banner={
        terminal ? (
          <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            Pesanan batal tidak bisa diubah.
          </p>
        ) : kunciOrder ? (
          <>
            <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Paket dan komposisi terkunci sejak H-1. Pembayaran & jadwal bisa diubah sebelum stok dilepas; data
              customer dan anak masih bisa diubah.
            </p>
            {punyaVaAktif && (
              <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                Pesanan ini punya VA aktif. Perubahan metode/diskon tidak mengubah tagihan NICEPAY lama; buat ulang
                VA dari menu order jika nominal harus berubah.
              </p>
            )}
          </>
        ) : undefined
      }
      customerComplete
      reviewCustomer={
        <p className="text-sm">
          <span className="font-medium">{cust.nama}</span> · {cust.noHp}
        </p>
      }
      customerCard={customerCard}
      validateExtra={() => (closingId == null ? {} : validateCustomer())}
      onFieldErrors={(errs) => {
        const next: FieldErrors = {}
        for (const [key, msg] of Object.entries(errs)) {
          if (CUSTOMER_KEYS.includes(key) || key.startsWith('anak.')) next[key] = msg
        }
        setCustErrors(next)
      }}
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
      readOnlyOrder={kunciOrder || terminal}
      hideSubmit={terminal}
      bayarEditable={bayarEditable}
      minKirim={minKirim}
      minPenyembelihan={minPenyembelihan}
      submitLabel="Simpan Perubahan"
      onSubmit={async (v) => {
        setCustErrors({})
        if (kunciOrder && isiPesananBerubah(v, initial, !bayarEditable)) {
          return 'Paket dan komposisi terkunci sejak H-1. Kembalikan perubahan tersebut, atau batalkan order lalu buat order baru.'
        }
        const simpanCustomer = kustomerBerubah && closingId != null
        if (simpanCustomer) {
          const resC = await fetch(`/api/closing/${closingId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              nama_customer: cust.nama.trim(),
              no_hp: cust.noHp.trim(),
              email_customer: cust.email.trim(),
              alamat: cust.alamat.trim(),
              jenis_customer: cust.jenisCustomer,
              id_sumber_informasi: cust.sumberInformasiId,
              sumber_kemitraan: cust.kemitraanId || null,
              anak: cust.anak.map((a) => ({
                nama_anak: a.nama_anak.trim(),
                tanggal_lahir: a.tanggal_lahir,
                tempat_lahir: a.tempat_lahir.trim(),
                jenis_kelamin: a.jenis_kelamin,
                nama_ayah: a.nama_ayah.trim(),
                nama_ibu: a.nama_ibu.trim(),
                keterangan: a.keterangan.trim() || null,
              })),
            }),
          })
          const jsonC = await resC.json().catch(() => ({}))
          if (!resC.ok) {
            if (jsonC?.field) setCustErrors((prev) => ({ ...prev, [jsonC.field]: jsonC.error }))
            return jsonC?.error ?? 'Gagal menyimpan data customer'
          }
        }

        const res = await fetch(`/api/orders/${orderId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            paket_id: v.paketId,
            qty: v.qty,
            olahan_daging: v.dagingId,
            olahan_jeroan: v.jeroanId,
            olahan_tumis: v.tumisId,
            olahan_ayam: v.ayamId,
            olahan_telur: v.telurId,
            addons: Object.entries(v.addonQty).map(([id_paket, q]) => ({ id_paket, qty: q })),
            inventory: v.invRows.map((r) => ({ sku: r.sku, qty: r.qty, harga: Number(r.harga) || 0 })),
            pilihan_komponen: Object.values(v.pilihan),
            jenis_hewan: v.jenisHewan,
            komponen_custom: v.komponenCustom,
            porsi_custom: v.porsiCustom,
            tipe_pembayaran: v.tipe,
            metode_pembayaran: v.metode,
            diskon: Number(v.diskon) || 0,
            jarak_kirim_hewan: v.jarakKirimHewan.trim() === '' ? null : Number(v.jarakKirimHewan),
            ongkir_nominal_hewan: v.hargaKirimHewan > 0 ? v.hargaKirimHewan : null,
            jarak_kirim_dekorasi: v.jarakKirimDekorasi.trim() === '' ? null : Number(v.jarakKirimDekorasi),
            waktu_penyembelihan: v.tanggalPenyembelihan
              ? new Date(`${v.tanggalPenyembelihan}T12:00:00+07:00`).toISOString()
              : null,
            jadwal_kirim: waktuIsoWIB(v.jadwalKirim),
            waktu_tiba: waktuTibaIso(v.jadwalKirim, v.waktuTiba),
          }),
        })
        const json = await res.json()
        if (!res.ok) {
          const pesan = json.error ?? 'Gagal menyimpan perubahan'
          return simpanCustomer ? `Data customer tersimpan, tetapi pesanan gagal: ${pesan}` : pesan
        }
        router.push('/orders')
        router.refresh()
        return null
      }}
    />
  )
}
