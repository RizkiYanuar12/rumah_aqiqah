'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import { ChevronDown, Download, X } from 'lucide-react'
import { fmtRp } from '@/lib/utils/format'
import type { JenisPoTampil, PoData, PoItem } from '@/lib/po'
import { satuanQty } from '@/lib/hpp-types'

const LABEL: Record<JenisPoTampil, string> = {
  hewan: 'Hewan',
  masak: 'Masak',
  lainnya: 'Lainnya',
}
const EDIT_KETERANGAN = new Set<JenisPoTampil>(['hewan', 'masak', 'lainnya'])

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
  jenis?: JenisPoTampil
  onClose: () => void
  onSaved?: () => void
}) {
  const editable = orderId != null
  const lainnya = jenis === 'lainnya'
  const [vendor, setVendor] = useState(String(data.nama_vendor ?? ''))
  const [vendorOptions, setVendorOptions] = useState<
    { id: number; nama: string; privileges?: string[] }[]
  >([])
  const [noPo, setNoPo] = useState(data.no_po)
  const [tglEksekusi, setTglEksekusi] = useState(data.tgl_eksekusi)
  const [items, setItems] = useState<PoItem[]>(data.items)
  const [keterangan, setKeterangan] = useState<string[]>(data.items.map((it) => it.keterangan ?? ''))
  // PO Lainnya memakai peta per id_baris karena daftar item bisa dimuat ulang per vendor.
  const [pilih, setPilih] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(data.items.map((it) => [it.id_baris ?? '', it.dipilih ?? true])),
  )
  const [ketMap, setKetMap] = useState<Record<string, string>>(() =>
    Object.fromEntries(data.items.map((it) => [it.id_baris ?? '', it.keterangan ?? ''])),
  )
  const [label, setLabel] = useState(data.label ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [vendorBuka, setVendorBuka] = useState(false)

  const tabelItems = lainnya ? items.filter((it) => it.id_baris && pilih[it.id_baris]) : items
  const hargaKosong = tabelItems.some((it) => Number(it.harga) <= 0)

  const bisaSimpan = lainnya
    ? !!Number(vendor) && !saving && !hargaKosong && (tabelItems.length > 0 || !!noPo)
    : !!Number(vendor) && !saving && !hargaKosong && items.length > 0

  useEffect(() => {
    let aktif = true
    fetch(`/api/vendor?jenis=${jenis}${lainnya && orderId != null ? `&orderId=${orderId}` : ''}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Gagal memuat vendor'))))
      .then((j: { items?: { id: number; nama: string; privileges?: string[] }[] }) => {
        if (!aktif) return
        setVendorOptions(j.items ?? [])
      })
      .catch(() => {
        if (aktif) setError('Gagal memuat daftar vendor')
      })
    return () => {
      aktif = false
    }
  }, [jenis, lainnya, orderId])


  // Saat vendor berganti di mode Lainnya, muat PO tersimpan/status kunci vendor itu.
  useEffect(() => {
    if (!lainnya || orderId == null || !vendor) return
    let aktif = true
    fetch(`/api/orders/${orderId}/po-lainnya?vendor=${vendor}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('gagal'))))
      .then((j: { preview?: PoData }) => {
        if (!aktif || !j.preview) return
        const p = j.preview
        setItems(p.items)
        setPilih(Object.fromEntries(p.items.map((it) => [it.id_baris ?? '', it.dipilih ?? false])))
        setKetMap(Object.fromEntries(p.items.map((it) => [it.id_baris ?? '', it.keterangan ?? ''])))
        setNoPo(p.no_po)
        setLabel(p.label ?? '')
        setTglEksekusi(p.tgl_eksekusi)
      })
      .catch(() => {
        if (aktif) setError('Gagal memuat PO vendor')
      })
    return () => {
      aktif = false
    }
  }, [lainnya, orderId, vendor])

  useEffect(() => {
    if (!vendorBuka) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVendorBuka(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [vendorBuka])

  // Judul dokumen PO harus update
  useEffect(() => {
    const judulAwal = document.title
    const nama = data.items?.[0]?.nama_customer?.replace(/[\\/:*?"<>|]/g, '').trim() || noPo || 'PO'
    const jenisJudul = lainnya ? label || 'Lainnya' : LABEL[jenis]
    document.title = `PO ${jenisJudul} - ${nama}.pdf`
    return () => {
      document.title = judulAwal
    }
  }, [jenis, lainnya, label, data.items, noPo])

  const total = tabelItems.reduce((s, it) => s + Number(it.harga) * Number(it.qty), 0)
  const vendorTerpilih = vendorOptions.find((o) => o.id === Number(vendor)) ?? null
  const vendorNama = vendorTerpilih?.nama || data.nama_vendor_label || '-'
  const vendorLabel = vendor
    ? `${vendorNama}${lainnya && vendorTerpilih?.privileges?.length ? ` — ${vendorTerpilih.privileges.join(', ')}` : ''}`
    : 'Pilih vendor…'

  // Grup mengikuti privilege pertama vendor, urutan grup = kemunculan pertama
  // pada daftar vendor terurut nama (tanpa hardcode daftar grup).
  const grupVendor = useMemo(() => {
    const map = new Map<string, typeof vendorOptions>()
    for (const o of vendorOptions) {
      const grup = o.privileges?.[0] ?? 'LAINNYA'
      const isi = map.get(grup)
      if (isi) isi.push(o)
      else map.set(grup, [o])
    }
    return [...map.entries()]
  }, [vendorOptions])

  async function simpan() {
    if (!editable || hargaKosong) return
    setSaving(true)
    setError(null)
    const body = lainnya
      ? {
          id_vendor: Number(vendor),
          label,
          id_baris: tabelItems.map((it) => it.id_baris),
          harga: tabelItems.map((it) => Number(it.harga)),
          keterangan: tabelItems.map((it) => ketMap[it.id_baris ?? ''] ?? ''),
        }
      : {
          nama_vendor: Number(vendor),
          ...(EDIT_KETERANGAN.has(jenis) ? { keterangan } : {}),
        }
    const res = await fetch(`/api/orders/${orderId}/po-${jenis}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const json = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) {
      setError(json?.error ?? 'Gagal menyimpan PO')
      return
    }
    if (json.deleted) {
      onClose()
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
        data-po-lainnya={lainnya ? true : undefined}
        className="max-h-[92vh] w-[min(900px,95vw)] overflow-y-auto rounded-xl border bg-white text-neutral-900 shadow-2xl"
      >
        <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b bg-white px-5 py-3">
          <p className="text-sm font-semibold">PO {LABEL[jenis]}</p>
          <div className="flex flex-wrap items-center gap-2">
            {editable && (
              <button
                type="button"
                onClick={simpan}
                disabled={!bisaSimpan}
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
              <div className="grid grid-cols-[7rem_1rem_minmax(0,1fr)] items-center gap-1">
                <span className="text-neutral-600">Nama Vendor</span>
                <span className="text-neutral-600">:</span>
                <span className="min-w-0 font-medium">
                  {!editable ? (
                    <span>{vendorLabel}</span>
                  ) : lainnya ? (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setVendorBuka((b) => !b)}
                        aria-haspopup="listbox"
                        aria-expanded={vendorBuka}
                        aria-label="Nama vendor"
                        className="no-print flex w-full items-center justify-between gap-2 border-b border-dotted border-neutral-500 bg-transparent px-1 py-0.5 text-left font-medium focus:outline-none"
                      >
                        <span className="truncate">{vendorLabel}</span>
                        <ChevronDown className="size-3.5 shrink-0 text-neutral-500" aria-hidden />
                      </button>
                      <span className="hidden print:inline">{vendorLabel}</span>
                      {vendorBuka && (
                        <>
                          <div
                            className="no-print fixed inset-0 z-10"
                            aria-hidden
                            onClick={() => setVendorBuka(false)}
                          />
                          <div
                            role="listbox"
                            aria-label="Daftar vendor"
                            className="no-print absolute top-full left-0 z-20 mt-1 max-h-72 w-full min-w-56 overflow-y-auto rounded-lg border bg-white p-1 shadow-lg"
                          >
                            <button
                              type="button"
                              role="option"
                              aria-selected={!vendor}
                              onClick={() => {
                                setVendor('')
                                setVendorBuka(false)
                              }}
                              className="block w-full rounded px-3 py-1.5 text-left text-[12px] text-neutral-500 hover:bg-neutral-100"
                            >
                              Pilih vendor...
                            </button>
                            {grupVendor.map(([grup, list]) => (
                              <div key={grup}>
                                <div className="mt-1 bg-neutral-100 px-3 py-1 text-[11px] font-bold tracking-wide text-black uppercase">
                                  {grup}
                                </div>
                                {list.map((o) => (
                                  <button
                                    key={o.id}
                                    type="button"
                                    role="option"
                                    aria-selected={Number(vendor) === o.id}
                                    onClick={() => {
                                      setVendor(String(o.id))
                                      setVendorBuka(false)
                                    }}
                                    className={`block w-full rounded px-3 py-1.5 text-left text-[12px] hover:bg-neutral-100 ${
                                      Number(vendor) === o.id ? 'bg-neutral-50 font-semibold' : ''
                                    }`}
                                  >
                                    {o.nama}
                                  </button>
                                ))}
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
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
                  )}
                </span>
              </div>
              {lainnya && (
                <div className="grid grid-cols-[7rem_1rem_minmax(0,1fr)] items-center gap-1">
                  <span className="text-neutral-600">Keperluan</span>
                  <span className="text-neutral-600">:</span>
                  <span className="min-w-0 font-medium">
                    {editable ? (
                      <textarea
                        rows={1}
                        value={label}
                        onChange={(e) => setLabel(e.target.value)}
                        placeholder="Buah / Snack Box / …"
                        aria-label="Keperluan PO"
                        className="w-full resize-none border-b border-dotted border-neutral-500 bg-transparent px-1 py-0.5 font-medium focus:outline-none [field-sizing:content]"
                      />
                    ) : (
                      label || '-'
                    )}
                  </span>
                </div>
              )}
            </div>
            <div className="space-y-1">
              <div className="grid grid-cols-[6.5rem_1rem_minmax(0,1fr)] items-center gap-1">
                <span className="text-neutral-600">Tgl. Eksekusi</span>
                <span className="text-neutral-600">:</span>
                <span className="font-medium tabular-nums">{fmtTanggalPo(tglEksekusi)}</span>
              </div>
              <div className="grid grid-cols-[6.5rem_1rem_minmax(0,1fr)] items-center gap-1">
                <span className="text-neutral-600">ID PO</span>
                <span className="text-neutral-600">:</span>
                <span className="font-medium tabular-nums">{noPo ?? '-'}</span>
              </div>
            </div>
          </div>

          {lainnya && editable && (
            <div className="no-print mt-4 rounded-lg border border-neutral-300 p-3">
              <p className="mb-2 text-xs font-semibold text-neutral-600">
                Pilih item untuk PO ini
              </p>
              <div className="space-y-1.5">
                {items.map((it) => {
                  const kunci = it.id_baris ?? ''
                  const sudahDiVendor = !!it.terkunci_vendor
                  return (
                    <label key={kunci} className="flex flex-wrap items-center gap-2 text-[12px]">
                      <input
                        type="checkbox"
                        checked={!!pilih[kunci]}
                        onChange={(e) =>
                          setPilih((p) => ({ ...p, [kunci]: e.target.checked }))
                        }
                      />
                      <span className="font-medium">{it.item}</span>
                      <span className="text-neutral-500">
                        {it.qty} {satuanQty(it.item)}
                      </span>
                      <span className="tabular-nums">
                        {Number(it.harga) > 0
                          ? `${fmtRp(it.harga)}${satuanQty(it.item) === 'km' ? '/km' : ''}`
                          : '-'}
                      </span>
                      {sudahDiVendor && (
                        <span className="text-amber-700">· sudah di PO {it.terkunci_vendor}</span>
                      )}
                    </label>
                  )
                })}
                {!items.length && (
                  <p className="text-[12px] text-neutral-500">Belum ada item untuk PO Lainnya.</p>
                )}
                {items.some((it) => satuanQty(it.item) === 'km') && (
                  <p className="mt-1 text-[11px] text-neutral-500">
                    Qty ongkir dalam km (kelebihan di atas batas gratis).
                  </p>
                )}
              </div>
            </div>
          )}

          <table className="mt-5 w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-neutral-100">
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">No.</th>
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">Nama Customer</th>
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">Item</th>
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">Keterangan</th>
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">Harga</th>
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">Qty</th>
                <th className="border border-neutral-400 px-2 py-1 text-center font-semibold">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {tabelItems.length ? (
                tabelItems.map((it, i) => (
                  <tr key={it.id_baris ?? i}>
                    <td className="border border-neutral-300 px-2 py-1.5 text-center tabular-nums">{i + 1}</td>
                    <td className="border border-neutral-300 px-2 py-1.5">{it.nama_customer ?? '-'}</td>
                    <td className="border border-neutral-300 px-2 py-1.5">{it.item}</td>
                    <td className="border border-neutral-300 px-2 py-1.5">
                      {editable && EDIT_KETERANGAN.has(jenis) ? (
                        <textarea
                          rows={1}
                          value={lainnya ? (ketMap[it.id_baris ?? ''] ?? '') : (keterangan[i] ?? '')}
                          onChange={(e) =>
                            lainnya
                              ? setKetMap((prev) => ({ ...prev, [it.id_baris ?? '']: e.target.value }))
                              : setKeterangan((prev) => prev.map((v, j) => (j === i ? e.target.value : v)))
                          }
                          maxLength={500}
                          placeholder="-"
                          aria-label={`Keterangan ${it.item}`}
                          className="block w-full min-w-30 resize-none bg-transparent focus:outline-none [field-sizing:content]"
                        />
                      ) : (
                        (it.keterangan ?? '-')
                      )}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-right whitespace-nowrap tabular-nums">
                      {lainnya && editable ? (
                        <input
                          type="number"
                          min={0}
                          inputMode="numeric"
                          value={Number(it.harga) || ''}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x) =>
                                x.id_baris === it.id_baris
                                  ? { ...x, harga: Number(e.target.value) }
                                  : x,
                              ),
                            )
                          }
                          aria-label={`Harga ${it.item}`}
                          className="w-24 border-b border-dotted border-neutral-500 bg-transparent px-1 py-0.5 text-right tabular-nums focus:outline-none"
                        />
                      ) : Number(it.harga) > 0 ? (
                        fmtRp(it.harga)
                      ) : (
                        '-'
                      )}
                      {satuanQty(it.item) === 'km' && (
                        <span className="ml-1 text-neutral-500">/km</span>
                      )}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-right tabular-nums">
                      {it.qty}
                      {satuanQty(it.item) === 'km' ? ' km' : ''}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1.5 text-right whitespace-nowrap tabular-nums">
                      {fmtRp(Number(it.harga) * Number(it.qty))}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="border border-neutral-300 px-2 py-2 text-center text-neutral-500">
                    {lainnya
                      ? 'Belum ada add-on dipilih.'
                      : `Order ini belum punya komponen ${LABEL[jenis].toLowerCase()}.`}
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="bg-neutral-100">
                <td colSpan={6} className="border border-neutral-400 px-2 py-2 text-center text-lg font-bold">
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
              Harga beli belum tersedia untuk semua item. PO tidak bisa disimpan.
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
                {data.kota ?? '-'}, {fmtTanggalPo(tglEksekusi)}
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
