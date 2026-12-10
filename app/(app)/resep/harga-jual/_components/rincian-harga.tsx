'use client'

import { useState } from 'react'
import { CircleCheck, Pencil, Plus, TriangleAlert } from 'lucide-react'
import { fmtRp } from '@/lib/utils/format'
import type { HppKomponenOpt } from '@/lib/hpp-types'
import { kunciHppVarian, type GridRow } from './logic'
import { Badge, btnGhost, btnMarun, btnTautan } from './ui'

export default function RincianHarga({
  komponen,
  hpp,
  baris,
  hppByVarian,
  tanggal,
  unit,
  tanpaHarga,
  belumBerlaku,
  onTambah,
  onEditUnit,
}: {
  komponen: HppKomponenOpt
  hpp?: { hpp_satuan: number; harga_jual: number | null; berlaku_mulai?: string | null }
  baris: GridRow[]
  hppByVarian: Map<string, number>
  tanggal: string
  unit: boolean
  tanpaHarga: boolean
  belumBerlaku: boolean
  onTambah: (id: string) => void
  onEditUnit: (id: string) => void
}) {
  const [filterJenis, setFilterJenis] = useState<'semua' | 'Jantan' | 'Betina'>('semua')
  const barisTampil = baris.filter((r) => filterJenis === 'semua' || r.jenis === filterJenis)
  const jantanCount = baris.filter((r) => r.jenis === 'Jantan').length
  const betinaCount = baris.filter((r) => r.jenis === 'Betina').length

  return (
    <div className="px-4 py-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
          Tipe komponen (urutan porsi) — {baris.length} varian terdaftar
        </p>
        {!unit && <button type="button" onClick={() => onTambah(komponen.id)} className={btnTautan}>+ Tambah Tipe Porsi</button>}
      </div>
      {unit ? (
        <div className={`flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 text-sm ${
          tanpaHarga || belumBerlaku ? 'border-emas/60 bg-emas/5 text-[#8a6700]' : 'border-border bg-card text-muted-foreground'
        }`}>
          {tanpaHarga || belumBerlaku ? <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden /> : <CircleCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />}
          <span className="flex-1">
            {belumBerlaku
              ? `Harga jual per unit ${komponen.nama_komponen} belum berlaku (mulai ${hpp?.berlaku_mulai ?? '-'}). Nilai: ${fmtRp(hpp?.harga_jual ?? 0)} · HPP: ${fmtRp(hpp?.hpp_satuan ?? 0)}`
              : tanpaHarga
                ? `Harga jual per unit komponen ${komponen.nama_komponen} belum diset.`
                : `Harga jual per unit: ${fmtRp(hpp?.harga_jual ?? 0)} · HPP satuan: ${fmtRp(hpp?.hpp_satuan ?? 0)}`}
          </span>
          <button type="button" onClick={() => onEditUnit(komponen.id)} className={tanpaHarga ? btnMarun : btnGhost}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" />{tanpaHarga ? 'Isi Harga Jual' : 'Ubah HPP'}
          </button>
        </div>
      ) : baris.length ? (
        <>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {([
              ['semua', `Semua Varian (${baris.length})`],
              ['Jantan', `Jantan (${jantanCount})`],
              ['Betina', `Betina (${betinaCount})`],
            ] as const).map(([nilai, label]) => (
              <button key={nilai} type="button" onClick={() => setFilterJenis(nilai)} aria-pressed={filterJenis === nilai}
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${filterJenis === nilai ? 'border-brand bg-brand/10 text-brand' : 'border-input text-muted-foreground hover:bg-muted'}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead><tr className="bg-muted/30 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                <th className="px-4 py-2.5">Jenis</th><th className="px-4 py-2.5">Tipe</th>
                <th className="px-4 py-2.5 text-right">Porsi</th><th className="px-4 py-2.5 text-right">HPP satuan (modal)</th>
                <th className="px-4 py-2.5 text-right">Harga jual komponen</th><th className="px-4 py-2.5">Periode berlaku</th>
                <th className="px-4 py-2.5">Status</th>
              </tr></thead>
              <tbody>{barisTampil.map((r) => {
                const kedaluwarsa = !!r.berlaku_sampai && r.berlaku_sampai < tanggal
                const belumBerlaku = !!r.berlaku_mulai && r.berlaku_mulai > tanggal
                const status = kedaluwarsa ? 'Kedaluwarsa' : belumBerlaku ? 'Belum berlaku' : 'Aktif'
                const hppVarian = hppByVarian.get(kunciHppVarian(komponen.id, String(r.jenis ?? ''), String(r.tipe ?? '')))
                return <tr key={`${r.hpp_components_id}|${r.jenis ?? ''}|${r.tipe}|${r.porsi}|${r.berlaku_mulai ?? ''}`} className="border-b last:border-0 hover:bg-muted/20">
                  <td className="px-4 py-2.5">{String(r.jenis ?? '') || '—'}</td>
                  <td className="px-3 py-2.5 pl-8 font-medium">{r.tipe}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.porsi} porsi</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{hppVarian ? fmtRp(hppVarian) : <span className="text-xs text-amber-700">Belum diset</span>}</td>
                  <td className="px-4 py-2.5 text-right font-medium text-brand tabular-nums">{fmtRp(r.harga_jual)}</td>
                  <td className="px-4 py-2.5 text-sm text-muted-foreground">{r.berlaku_mulai ?? '—'}{r.berlaku_sampai ? ` → ${r.berlaku_sampai}` : ''}</td>
                  <td className="px-4 py-2.5"><Badge tone={kedaluwarsa ? 'gray' : belumBerlaku ? 'amber' : 'hijau'}>{status}</Badge></td>
                </tr>
              })}</tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emas/60 bg-emas/5 px-3 py-2 text-sm text-[#8a6700]">
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden />
          <span className="flex-1">Belum ada isi harga jual untuk komponen {komponen.nama_komponen} (tidak termasuk pada daftar harga cabang).</span>
          <button type="button" onClick={() => onTambah(komponen.id)} className={btnMarun}><Plus className="mr-1.5 h-4 w-4" />Isi Harga Jual</button>
        </div>
      )}
    </div>
  )
}
