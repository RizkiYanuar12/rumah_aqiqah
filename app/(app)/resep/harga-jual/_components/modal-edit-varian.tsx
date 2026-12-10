'use client'

import { useState } from 'react'
import { TriangleAlert, X } from 'lucide-react'
import type { HppKomponenOpt, HppPriceView } from '@/lib/hpp-types'
import { barisHppVarianAktif, keyBaris, kirim, type GridRow } from './logic'
import ModalShell, { Badge, btnGhost, btnMarun, inputCls } from './ui'

type BarisModal = {
  kunci: string
  jenis: string
  tipe: string
  porsi: number
  hpp: string
  hppAwal: string
  hppMulai: string
  jual: string
  jualAwal: string
  mulai: string
  mulaiAwal: string
  sampai: string
  sampaiAwal: string
}

export default function ModalEditVarian({
  k,
  baris,
  hppRows,
  idLokasi,
  namaLokasi,
  tanggal,
  onClose,
  onSaved,
  onPartialSaved,
}: {
  k: HppKomponenOpt
  baris: GridRow[]
  hppRows: HppPriceView[]
  idLokasi: string
  namaLokasi: string
  tanggal: string
  onClose: () => void
  onSaved: () => void
  onPartialSaved: () => void
}) {
  const buatAwal = (): BarisModal[] =>
    baris.map((r) => {
      const h = barisHppVarianAktif(hppRows, k.id, String(r.jenis ?? ''), String(r.tipe ?? ''), tanggal)
      return {
        kunci: keyBaris(r),
        jenis: String(r.jenis ?? ''),
        tipe: String(r.tipe ?? ''),
        porsi: Number(r.porsi),
        hpp: h ? String(h.hpp_satuan) : '',
        hppAwal: h ? String(h.hpp_satuan) : '',
        hppMulai: h?.berlaku_mulai ?? tanggal,
        jual: String(r.harga_jual),
        jualAwal: String(r.harga_jual),
        mulai: r.berlaku_mulai ?? '',
        mulaiAwal: r.berlaku_mulai ?? '',
        sampai: r.berlaku_sampai ?? '',
        sampaiAwal: r.berlaku_sampai ?? '',
      }
    })

  const [draft, setDraft] = useState<BarisModal[]>(buatAwal)
  const [filter, setFilter] = useState<'semua' | 'Jantan' | 'Betina'>('semua')
  const [massMulai, setMassMulai] = useState('')
  const [massSampai, setMassSampai] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const jumlahJantan = draft.filter((r) => r.jenis === 'Jantan').length
  const jumlahBetina = draft.filter((r) => r.jenis === 'Betina').length
  const tipeList = [...new Set(draft.map((r) => r.tipe))].sort()
  const tampil = draft.filter((r) => filter === 'semua' || r.jenis === filter)

  const ubah = (kunci: string, patch: Partial<BarisModal>) =>
    setDraft((s) => s.map((r) => (r.kunci === kunci ? { ...r, ...patch } : r)))

  const terapkanMassal = () => {
    setDraft((s) =>
      s.map((r) =>
        filter === 'semua' || r.jenis === filter
          ? { ...r, mulai: massMulai || r.mulai, sampai: massSampai || r.sampai }
          : r,
      ),
    )
  }

  const simpan = async () => {
    const perubahanHpp = draft.filter((r) => r.hpp !== r.hppAwal)
    const perubahanJual = draft.filter(
      (r) => r.jual !== r.jualAwal || r.mulai !== r.mulaiAwal || r.sampai !== r.sampaiAwal,
    )
    if (perubahanHpp.some((r) => !r.hpp.trim() || !Number.isFinite(Number(r.hpp)) || Number(r.hpp) < 0)) {
      setErr('HPP pada varian yang diubah harus berupa angka nol atau lebih')
      return
    }
    if (perubahanJual.some((r) => !r.jual.trim() || !Number.isFinite(Number(r.jual)) || Number(r.jual) < 0)) {
      setErr('Harga jual pada varian yang diubah harus berupa angka nol atau lebih')
      return
    }
    setBusy(true)
    setErr('')
    let berhasil = 0
    const jumlahPerubahan = perubahanHpp.length + perubahanJual.length
    try {
      for (const r of draft) {
        if (r.hpp !== r.hppAwal) {
          await kirim('/api/hpp', 'PUT', {
            hpp_components_id: k.id,
            jenis: r.jenis,
            tipe: r.tipe,
            id_lokasi: idLokasi,
            hpp_satuan: Number(r.hpp),
            berlaku_mulai: r.hppMulai || tanggal,
          })
          berhasil++
          setDraft((state) => state.map((item) => item.kunci === r.kunci
            ? { ...item, hppAwal: r.hpp }
            : item))
        }
        if (r.jual !== r.jualAwal || r.mulai !== r.mulaiAwal || r.sampai !== r.sampaiAwal) {
          await kirim('/api/hpp/jual', 'POST', {
            hpp_components_id: k.id,
            jenis: r.jenis,
            id_lokasi: idLokasi,
            kunci_lama: {
              jenis: r.jenis,
              tipe: r.tipe,
              porsi: r.porsi,
              berlaku_mulai: r.mulaiAwal,
            },
            tipe: r.tipe,
            porsi: r.porsi,
            harga_jual: Number(r.jual),
            berlaku_mulai: r.mulai,
            berlaku_sampai: r.sampai || null,
          })
          berhasil++
          setDraft((state) => state.map((item) => item.kunci === r.kunci
            ? { ...item, jualAwal: r.jual, mulaiAwal: r.mulai, sampaiAwal: r.sampai }
            : item))
        }
      }
      onSaved()
    } catch (e) {
      const pesan = e instanceof Error ? e.message : 'Gagal menyimpan perubahan'
      if (berhasil > 0) {
        onPartialSaved()
        setErr(`${berhasil} dari ${jumlahPerubahan} perubahan berhasil disimpan. Sisanya belum tersimpan. ${pesan}`)
      } else {
        setErr(pesan)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <ModalShell
      label="Kelola HPP dan harga jual per varian"
      className="flex max-h-[92vh] w-[min(1100px,96vw)] flex-col"
      onClose={onClose}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-6 py-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Kelola HPP &amp; Harga jual per Varian</h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full bg-brand/10 px-2 py-0.5 font-medium text-brand">
              {draft.length} Varian Aktif (Tipe {tipeList[0]} – {tipeList[tipeList.length - 1]})
            </span>
            <span>Komponen: {k.nama_komponen} · Kategori: {k.kategori} · Lokasi: {namaLokasi} · HPP Pokok per Varian</span>
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup" className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-input hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
        <div className="flex flex-wrap items-center gap-2">
          {([
            ['semua', `Semua Varian (${draft.length})`],
            ['Jantan', `Jantan (${jumlahJantan})`],
            ['Betina', `Betina (${jumlahBetina})`],
          ] as const).map(([nilai, label]) => (
            <button
              key={nilai}
              type="button"
              onClick={() => setFilter(nilai)}
              aria-pressed={filter === nilai}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                filter === nilai ? 'border-brand bg-brand/10 text-brand' : 'border-input text-muted-foreground hover:bg-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-2 rounded-lg border border-red-200 bg-red-50/50 px-3 py-2">
          <TriangleAlert className="mb-2 h-4 w-4 text-red-600" aria-hidden />
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Periode Harga Jual Massal — mulai
            <input type="date" value={massMulai} onChange={(e) => setMassMulai(e.target.value)} className={`${inputCls} h-8`} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Harga jual berlaku s.d.
            <input type="date" value={massSampai} onChange={(e) => setMassSampai(e.target.value)} className={`${inputCls} h-8`} />
          </label>
          <button type="button" onClick={terapkanMassal} disabled={!massMulai && !massSampai} className="inline-flex h-8 items-center rounded-lg border border-brand px-3 text-xs font-semibold text-brand hover:bg-brand/5 disabled:opacity-50">
            Terapkan ke Varian Terpilih
          </button>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead>
              <tr className="bg-muted/30 text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                <th className="px-4 py-2.5">Varian &amp; Tipe</th>
                <th className="px-4 py-2.5 text-right">Porsi</th>
                <th className="px-4 py-2.5">HPP Satuan (Modal)</th>
                <th className="px-4 py-2.5">Harga Jual Komponen</th>
                <th className="px-4 py-2.5">Periode Berlaku</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((r) => {
                const kedaluwarsa = !!r.sampai && r.sampai < tanggal
                const belumBerlaku = !!r.mulai && r.mulai > tanggal
                return (
                  <tr key={r.kunci} className="border-b last:border-0">
                    <td className="px-4 py-2.5">
                      <span className="font-medium">{r.jenis || '—'}</span>
                      <span className="ml-2 text-muted-foreground">Tipe {r.tipe}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{r.porsi} porsi</td>
                    <td className="px-4 py-2.5">
                      <input value={r.hpp} onChange={(e) => ubah(r.kunci, { hpp: e.target.value })} inputMode="numeric" aria-label={`HPP ${r.jenis} ${r.tipe}`} className={`${inputCls} w-32 text-right tabular-nums`} />
                    </td>
                    <td className="px-4 py-2.5">
                      <input value={r.jual} onChange={(e) => ubah(r.kunci, { jual: e.target.value })} inputMode="numeric" aria-label={`Harga jual ${r.jenis} ${r.tipe}`} className={`${inputCls} w-32 text-right tabular-nums`} />
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-col gap-1">
                        <input type="date" value={r.mulai} onChange={(e) => ubah(r.kunci, { mulai: e.target.value })} aria-label={`Mulai ${r.jenis} ${r.tipe}`} className={`${inputCls} h-8`} />
                        <input type="date" value={r.sampai} onChange={(e) => ubah(r.kunci, { sampai: e.target.value })} aria-label={`Sampai ${r.jenis} ${r.tipe}`} className={`${inputCls} h-8`} />
                      </div>
                    </td>
                    <td className="px-4 py-2.5"><Badge tone={kedaluwarsa ? 'gray' : belumBerlaku ? 'amber' : 'hijau'}>{kedaluwarsa ? 'Kedaluwarsa' : belumBerlaku ? 'Belum berlaku' : 'Aktif'}</Badge></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4">
        {err && <p role="alert" aria-live="assertive" className="w-full text-sm text-red-600">{err}</p>}
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <TriangleAlert className="h-4 w-4 shrink-0 text-red-600" aria-hidden />
          Perubahan HPP dan harga jual per varian memperbarui perhitungan HPP paket &amp; akurasi closing di cabang {namaLokasi}.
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
