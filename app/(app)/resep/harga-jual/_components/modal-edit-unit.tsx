'use client'

import { useState } from 'react'
import { TriangleAlert, X } from 'lucide-react'
import { fmtRp } from '@/lib/utils/format'
import type { HppKomponenOpt, HppPriceView } from '@/lib/hpp-types'
import { kirim } from './logic'
import ModalShell, { btnGhost, btnMarun, inputCls } from './ui'

export default function ModalEditUnit({
  k,
  hpp,
  idLokasi,
  namaLokasi,
  tanggal,
  onClose,
  onSaved,
}: {
  k: HppKomponenOpt
  hpp?: HppPriceView
  idLokasi: string
  namaLokasi: string
  tanggal: string
  onClose: () => void
  onSaved: () => void
}) {
  const [hppSatuan, setHppSatuan] = useState(hpp ? String(hpp.hpp_satuan) : '')
  const [jual, setJual] = useState(hpp?.harga_jual != null ? String(hpp.harga_jual) : '')
  const [mulai, setMulai] = useState(hpp?.berlaku_mulai ?? tanggal)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const margin = (Number(jual) || 0) - (Number(hppSatuan) || 0)

  const simpan = async () => {
    if (!hppSatuan || !jual || Number(hppSatuan) < 0 || Number(jual) < 0) {
      setErr('Isi HPP satuan dan harga jual komponen')
      return
    }
    setBusy(true)
    setErr('')
    try {
      await kirim('/api/hpp', 'PUT', {
        hpp_components_id: k.id,
        jenis: '',
        tipe: '',
        id_lokasi: idLokasi,
        hpp_satuan: Number(hppSatuan),
        harga_jual: Number(jual),
        berlaku_mulai: mulai,
      })
      onSaved()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ModalShell label="Ubah HPP dan harga jual komponen" className="w-[min(700px,96vw)]" onClose={onClose}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-6 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-foreground">Ubah HPP &amp; Harga Jual Komponen</h2>
            <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-brand uppercase">Tarif non-varian / flat</span>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${
              hpp ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-emas/60 bg-emas/10 text-[#8a6700]'
            }`}>
              <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${hpp ? 'bg-emerald-500' : 'bg-emas'}`} />
              Status: {hpp ? 'Aktif' : 'Belum aktif'}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Komponen: {k.nama_komponen} · Lokasi {namaLokasi} · Tanpa pemberian porsi hewan
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup" className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-input hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-6 py-5">
        <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TriangleAlert className="h-4 w-4 text-red-600" aria-hidden />
              <p className="text-sm font-semibold text-red-700">Konfigurasi Tarif: {k.nama_komponen}</p>
              <span className="rounded-md border border-input bg-background px-2 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">Komponen flat</span>
            </div>
            <span className="text-[11px] text-muted-foreground tabular-nums">ID: {k.id.slice(0, 8)}</span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">HPP Satuan (Modal Pokok / Vendor)</p>
              <div className="relative mt-1">
                <span aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">Rp</span>
                <input
                  value={hppSatuan}
                  onChange={(e) => setHppSatuan(e.target.value)}
                  inputMode="numeric"
                  aria-label="HPP satuan"
                  className={`${inputCls} w-full pr-14 pl-9 text-right tabular-nums`}
                />
                <span aria-hidden className="absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">/ paket</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                Komponen: {k.nama_komponen} · Lokasi {namaLokasi} · Tanpa Pembagian Porsi Hewan
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Harga Jual Pelanggan (PriceList)</p>
              <div className="relative mt-1">
                <span aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">Rp</span>
                <input
                  value={jual}
                  onChange={(e) => setJual(e.target.value)}
                  inputMode="numeric"
                  aria-label="Harga jual komponen"
                  className={`${inputCls} w-full pl-9 text-right tabular-nums`}
                />
              </div>
              <p className={`mt-1 text-xs font-medium tabular-nums ${margin < 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                Margin: {fmtRp(margin)}
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Periode Berlaku Tarif
              <input type="date" value={mulai} onChange={(e) => setMulai(e.target.value)} aria-label="Periode berlaku tarif" className={inputCls} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              s/d
              <input value="Permanent (Tanpa batas)" readOnly aria-label="Berlaku sampai" className={`${inputCls} bg-muted/40 text-muted-foreground`} />
            </label>
          </div>
        </div>
        {err && <p role="alert" className="mt-3 text-sm text-red-600">{err}</p>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4">
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <TriangleAlert className="h-4 w-4 shrink-0 text-red-600" aria-hidden />
          Perubahan HPP dan harga jual komponen otomatis memperbarui perhitungan HPP paket &amp; akurasi closing di cabang {namaLokasi}.
        </p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClose} disabled={busy} className={btnGhost}>Batal</button>
          <button type="button" onClick={simpan} disabled={busy} className={btnMarun}>
            {busy ? 'Menyimpan…' : 'Simpan Perubahan'}
          </button>
        </div>
      </div>
    </ModalShell>
  )
}
