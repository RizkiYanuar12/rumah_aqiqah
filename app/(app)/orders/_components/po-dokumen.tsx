'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { Download, X } from 'lucide-react'
import { fmtDate, fmtRp } from '@/lib/utils/format'
import type { JenisPo, PoData, PoItem } from '@/lib/po'

const LABEL: Record<JenisPo, string> = {
  hewan: 'Hewan',
  masak: 'Masak',
  dekorasi: 'Dekorasi',
  fotografer: 'Fotografer',
}
const EDIT_KETERANGAN = new Set<JenisPo>(['hewan', 'masak', 'dekorasi', 'fotografer'])

const fmtTanggalPo = (iso: string | null | undefined) =>
  !iso || isNaN(+new Date(iso))
    ? '-'
    : new Date(iso)
        .toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          timeZone: 'Asia/Jakarta',
        })
        .replace(/ /g, '-')

export default function PoDokumen({
  data,
  orderId,
  jenis = 'hewan',
  onClose,
  onSaved,
}: {
  data: PoData
  orderId?: number
  jenis?: JenisPo
  onClose: () => void
  onSaved?: () => void
}) {
  const editable = orderId != null
  const [vendor, setVendor] = useState(String(data.nama_vendor ?? ''))
  const [vendorOptions, setVendorOptions] = useState<{ id: number; nama: string }[]>([])
  const [rekening, setRekening] = useState(data.rekening ?? '')
  const [noPo, setNoPo] = useState(data.no_po)
  const [items] = useState<PoItem[]>(data.items)
  const [keterangan, setKeterangan] = useState<string[]>(data.items.map((it) => it.keterangan ?? ''))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hargaKosong = items.some((it) => Number(it.harga) <= 0)

  useEffect(() => {
    let aktif = true
    fetch(`/api/vendor?jenis=${jenis}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Gagal memuat vendor'))))
      .then((j: { items?: { id: number; nama: string }[] }) => {
        if (aktif) setVendorOptions(j.items ?? [])
      })
      .catch(() => {
        if (aktif) setError('Gagal memuat daftar vendor')
      })
    return () => {
      aktif = false
    }
  }, [jenis])

  // Judul dokumen PO harus update
  useEffect(() => {
    const judulAwal = document.title
    const nama = data.items?.[0]?.nama_customer?.replace(/[\\/:*?"<>|]/g, '').trim() || noPo || 'PO'
    document.title = `PO ${LABEL[jenis]} - ${nama}.pdf`
    return () => {
      document.title = judulAwal
    }
  }, [jenis, data.items, noPo])

  const total = items.reduce((s, it) => s + Number(it.harga) * Number(it.qty), 0)
  const vendorNama =
    vendorOptions.find((o) => o.id === Number(vendor))?.nama || data.nama_vendor_label || '-'

  async function simpan() {
    if (!editable || hargaKosong) return
    setSaving(true)
    setError(null)
    const res = await fetch(`/api/orders/${orderId}/po-${jenis}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nama_vendor: Number(vendor),
        rekening,
        ...(EDIT_KETERANGAN.has(jenis) ? { keterangan } : {}),
      }),
    })
    const json = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) {
      setError(json?.error ?? 'Gagal menyimpan PO')
      return
    }
    setNoPo(json.po?.no_po ?? noPo)
    onSaved?.()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`PO ${LABEL[jenis]} ${noPo ?? ''}`}
      data-cetak-wrapper
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        data-cetak
        data-po-hewan={jenis === 'hewan' ? true : undefined}
        data-po-masak={jenis === 'masak' ? true : undefined}
        data-po-dekorasi={jenis === 'dekorasi' ? true : undefined}
        data-po-fotografer={jenis === 'fotografer' ? true : undefined}
        className="max-h-[92vh] w-[min(900px,95vw)] overflow-y-auto rounded-xl border bg-white text-neutral-900 shadow-2xl"
      >
        <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b bg-white px-5 py-3">
          <p className="text-sm font-semibold">PO {LABEL[jenis]}</p>
          <div className="flex flex-wrap items-center gap-2">
            {editable && (
              <button
                type="button"
                onClick={simpan}
                disabled={saving || hargaKosong || !Number(vendor) || !items.length}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-brand px-3 text-sm font-semibold text-brand hover:bg-brand/5 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50"
              >
                {saving ? 'Menyimpan…' : 'Simpan'}
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!noPo}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none disabled:opacity-50"
            >
              <Download className="size-4" aria-hidden />
              Unduh PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup PO"
              className="inline-flex size-11 items-center justify-center rounded-lg border hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-emas focus-visible:outline-none"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        </div>

        <div className="px-6 py-7 text-[13px] sm:px-10">
          <header className="border-b border-neutral-800 pb-3">
            <Image
              src="/logo.png"
              alt="Rumah Aqiqah"
              width={120}
              height={36}
              className="block h-10 w-auto sm:h-14"
            />
            <p className="mt-2 text-[11px] text-neutral-700">
              Jl. Golf Barat Raya No.36, Sukamiskin, Kec. Arcamanik, Kota Bandung, Jawa Barat 40293
              Bandung 6285103548744
            </p>
          </header>

          <h2 className="mt-5 text-center text-lg font-bold">Purchase Order</h2>

          <div className="mt-4 flex flex-wrap justify-between gap-x-8 gap-y-1">
            <div className="space-y-1">
              <div className="flex items-end gap-1">
                <span className="w-28 shrink-0 text-neutral-600">Nama Vendor</span>
                <span className="min-w-0 flex-1 font-medium">
                  :{' '}
                  {editable ? (
                    <select
                      value={vendor}
                      onChange={(e) => setVendor(e.target.value)}
                      aria-label="Nama vendor"
                      className="w-full border-b border-dotted border-neutral-500 bg-transparent px-1 py-0.5 font-medium focus:outline-none"
                    >
                      <option value="">Pilih vendor {LABEL[jenis].toLowerCase()}…</option>
                      {vendorOptions.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.nama}
                        </option>
                      ))}
                    </select>
                  ) : (
                    vendorNama
                  )}
                </span>
              </div>
              <div className="flex items-end gap-1">
                <span className="w-28 shrink-0 text-neutral-600">Rekening</span>
                <span className="min-w-0 flex-1 font-medium">
                  :{' '}
                  {editable ? (
                    <input
                      value={rekening}
                      onChange={(e) => setRekening(e.target.value)}
                      placeholder="Nomor rekening / bank"
                      aria-label="Rekening vendor"
                      className="w-full border-b border-dotted border-neutral-500 bg-transparent px-1 py-0.5 font-medium focus:outline-none"
                    />
                  ) : (
                    rekening || '-'
                  )}
                </span>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex gap-1">
                <span className="w-24 shrink-0 text-neutral-600">Tgl. Eksekusi</span>
                <span className="font-medium tabular-nums">: {fmtTanggalPo(data.tgl_eksekusi)}</span>
              </div>
              <div className="flex gap-1">
                <span className="w-24 shrink-0 text-neutral-600">ID PO</span>
                <span className="font-medium tabular-nums">: {noPo ?? '-'}</span>
              </div>
            </div>
          </div>

          <table className="mt-5 w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-neutral-100">
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">No</th>
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">Nama Customer</th>
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">Item</th>
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">Keterangan</th>
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">Jam Kirim</th>
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">Harga</th>
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">Qty</th>
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {items.length ? (
                items.map((it, i) => (
                  <tr key={i}>
                    <td className="border border-neutral-300 px-2 py-1.5 text-center tabular-nums">{i + 1}</td>
                    <td className="border border-neutral-300 px-2 py-1.5">{it.nama_customer ?? '-'}</td>
                    <td className="border border-neutral-300 px-2 py-1.5">{it.item}</td>
                    <td className="border border-neutral-300 px-2 py-1.5">
                      {editable && EDIT_KETERANGAN.has(jenis) ? (
                        <input
                          value={keterangan[i] ?? ''}
                          onChange={(e) =>
                            setKeterangan((prev) => prev.map((v, j) => (j === i ? e.target.value : v)))
                          }
                          maxLength={500}
                          placeholder="-"
                          aria-label={`Keterangan ${it.item}`}
                          className="w-full min-w-30 bg-transparent focus:outline-none"
                        />
                      ) : (
                        (it.keterangan ?? '-')
                      )}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-center whitespace-nowrap tabular-nums">
                      {it.jam_kirim ?? '-'}
                      <span className="block text-[10px] text-neutral-500">
                        {fmtDate(jenis === 'hewan' ? it.tgl_penyembelihan : it.tgl_kirim)}
                      </span>
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-right whitespace-nowrap tabular-nums">
                      {Number(it.harga) > 0 ? fmtRp(it.harga) : '-'}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-right tabular-nums">{it.qty}</td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-right whitespace-nowrap tabular-nums">
                      {fmtRp(Number(it.harga) * Number(it.qty))}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="border border-neutral-300 px-2 py-2 text-center text-neutral-500">
                    Order ini belum punya komponen {LABEL[jenis].toLowerCase()}.
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="bg-neutral-100">
                <td colSpan={7} className="border border-neutral-400 px-2 py-2 text-center text-lg font-bold">
                  Total
                </td>
                <td className="border border-neutral-400 px-2 py-2 text-right font-bold whitespace-nowrap tabular-nums">
                  {fmtRp(total)}
                </td>
              </tr>
            </tfoot>
          </table>

          {editable && hargaKosong && (
            <p role="alert" className="no-print mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Harga beli belum tersedia untuk semua item pada tanggal transaksi. PO tidak bisa disimpan.
            </p>
          )}
          {error && (
            <p role="alert" className="no-print mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="mt-16 flex flex-wrap items-start justify-between gap-8 text-[12px]">
            <div className="text-center">
              <p>Vendor</p>
              <p className="mt-12 border-t border-neutral-500 px-8 pt-1 font-medium">{vendorNama}</p>
            </div>
            <div className="text-center">
              <p className="text-right">
                {data.kota ?? '-'}, {fmtTanggalPo(data.tgl_eksekusi)}
              </p>
              <p className="mt-1">Petugas</p>
              <p className="mt-12 border-t border-neutral-500 px-8 pt-1">&nbsp;</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
